"""
Unravel tracer: runs Python code step by step and records what happens.

For every step it records:
  - which line is running and what kind of event it is (line / call / return / exception)
  - the call stack: every active function with its local variables
  - the heap: every list, dict, object, etc. that a variable points to
  - any new output printed since the previous step

Usage:
    python tracer.py my_program.py          # trace a file
    echo "x = 1" | python tracer.py         # trace code from stdin

NOTE: this file does NOT make running untrusted code safe. It runs code in the
same process. Safety (time/memory limits, no file or network access) comes in
Phase 3, when the tracer runs inside a Docker container.
"""

import builtins
import io
import json
import sys
import types

USER_FILENAME = "<user_code>"   # name we compile the user's code under, so we can tell their frames apart
MAX_STEPS = 1000                # stop runaway programs like `while True: pass`
MAX_STR_LEN = 200               # long strings are shortened in the trace
MAX_ITEMS = 100                 # long lists/dicts only show their first items
MAX_DEPTH = 20                  # how deep we follow nested objects

PRIMITIVES = (int, float, bool, str, type(None))


class StepLimitReached(Exception):
    """Raised inside the tracer when the program takes too many steps."""


class Tracer:
    def __init__(self, code, max_steps=MAX_STEPS):
        self.code = code
        self.max_steps = max_steps
        self.steps = []
        self.stdout = io.StringIO()
        self.stdout_len = 0          # how much output we've already recorded
        self.object_ids = {}         # id(obj) -> short stable id like "1", "2", ...
        self.keep_alive = []         # hold references so Python can't reuse an id() mid-trace


    # Turning Python values into JSON


    def ref_id(self, obj):
        """Give each object a short id that stays the same for the whole trace."""
        key = id(obj)
        if key not in self.object_ids:
            self.object_ids[key] = str(len(self.object_ids) + 1)
            self.keep_alive.append(obj)
        return self.object_ids[key]

    def encode(self, value, heap, depth=0):
        """
        Encode a value for the trace.
        Simple values (numbers, strings, booleans, None) are stored inline.
        Everything else is stored once in `heap`, and variables point to it by id.
        This is what lets the frontend draw arrows, and show when two
        variables share the same list.
        """
        if isinstance(value, PRIMITIVES):
            return self.encode_primitive(value)

        obj_id = self.ref_id(value)
        if obj_id not in heap and depth < MAX_DEPTH:
            heap[obj_id] = None                     # placeholder first, so cycles (a.next = a) don't loop forever
            heap[obj_id] = self.encode_heap_object(value, heap, depth + 1)
        return {"kind": "ref", "id": obj_id}

    def encode_primitive(self, value):
        type_name = type(value).__name__
        if isinstance(value, str) and len(value) > MAX_STR_LEN:
            value = value[:MAX_STR_LEN] + "…"
        if isinstance(value, float) and (value != value or value in (float("inf"), float("-inf"))):
            value = repr(value)                     # NaN and infinity aren't valid JSON
        if isinstance(value, int) and not isinstance(value, bool) and abs(value) > 2**53:
            value = str(value)                      # huge ints would lose precision in JavaScript
        return {"kind": "prim", "type": type_name, "value": value}

    def encode_heap_object(self, obj, heap, depth):
        if isinstance(obj, (list, tuple, set, frozenset)):
            items = list(obj)
            if isinstance(obj, (set, frozenset)):
                items = sorted(items, key=repr)     # sets have no order; sort so steps don't flicker
            return {
                "type": type(obj).__name__,
                "items": [self.encode(item, heap, depth) for item in items[:MAX_ITEMS]],
                "length": len(items),
            }

        if isinstance(obj, dict):
            entries = list(obj.items())
            return {
                "type": "dict",
                "entries": [
                    [self.encode(k, heap, depth), self.encode(v, heap, depth)]
                    for k, v in entries[:MAX_ITEMS]
                ],
                "length": len(entries),
            }

        if isinstance(obj, types.FunctionType):
            code = obj.__code__
            params = list(code.co_varnames[:code.co_argcount])
            return {"type": "function", "name": obj.__name__, "params": params}

        if isinstance(obj, type):
            return {"type": "class", "name": obj.__name__}

        if isinstance(obj, types.ModuleType):
            return {"type": "module", "name": obj.__name__}

        if isinstance(obj, (types.BuiltinFunctionType, types.MethodType)):
            return {"type": "function", "name": getattr(obj, "__name__", "?"), "builtin": True}

        if hasattr(obj, "__dict__"):
            # an instance of a user class, e.g. a linked list Node
            attrs = {
                name: self.encode(val, heap, depth)
                for name, val in vars(obj).items()
                if not name.startswith("__")
            }
            return {"type": "object", "class": type(obj).__name__, "attrs": attrs}

        return {"type": "other", "class": type(obj).__name__, "repr": repr(obj)[:MAX_STR_LEN]}


    # Recording steps


    @staticmethod
    def is_user_frame(frame):
        return frame.f_code.co_filename == USER_FILENAME

    @staticmethod
    def clean_locals(f_locals):
        """Hide Python's internal names like __builtins__ and __name__."""
        return {k: v for k, v in dict(f_locals).items() if not k.startswith("__")}

    def build_stack(self, frame, heap):
        """Walk from the current frame back to the start, keeping only the user's frames."""
        stack = []
        while frame is not None:
            if self.is_user_frame(frame):
                name = frame.f_code.co_name
                stack.append({
                    "func": "global" if name == "<module>" else name,
                    "line": frame.f_lineno,
                    "locals": {
                        k: self.encode(v, heap)
                        for k, v in self.clean_locals(frame.f_locals).items()
                    },
                })
            frame = frame.f_back
        stack.reverse()                             # outermost first: global, then the functions it called
        return stack

    def take_output(self):
        """Return only the text printed since the last step."""
        full = self.stdout.getvalue()
        new = full[self.stdout_len:]
        self.stdout_len = len(full)
        return new

    def record(self, frame, event, arg):
        if len(self.steps) >= self.max_steps:
            raise StepLimitReached()

        heap = {}
        step = {
            "step": len(self.steps) + 1,
            "event": event,
            "line": frame.f_lineno,
            "func": "global" if frame.f_code.co_name == "<module>" else frame.f_code.co_name,
            "stack": self.build_stack(frame, heap),
            "heap": heap,
            "stdout_delta": self.take_output(),
        }
        if event == "return":
            step["return_value"] = self.encode(arg, heap)
        if event == "exception":
            exc_type, exc_value, _ = arg
            step["exception"] = {"type": exc_type.__name__, "message": str(exc_value)}
        self.steps.append(step)

    def trace_function(self, frame, event, arg):
        # Only trace the user's own code, not Python's internals or libraries.
        if not self.is_user_frame(frame):
            return None
        # Skip the "call" event for the program itself (it has no real line yet).
        if not (event == "call" and frame.f_code.co_name == "<module>"):
            self.record(frame, event, arg)
        return self.trace_function


    # Running the code


    def run(self):
        result = {"code": self.code, "steps": self.steps, "truncated": False, "error": None}

        # 1. Compile first, so syntax errors are reported cleanly.
        try:
            compiled = compile(self.code, USER_FILENAME, "exec")
        except SyntaxError as e:
            result["error"] = {"type": "SyntaxError", "message": e.msg, "line": e.lineno}
            return result

        # 2. Give the program its own globals, and block input() (there's no keyboard in a trace).
        safe_builtins = dict(vars(builtins))
        safe_builtins["input"] = _no_input
        user_globals = {"__name__": "__main__", "__builtins__": safe_builtins}

        # 3. Run it with output redirected and the tracer switched on.
        real_stdout = sys.stdout
        sys.stdout = self.stdout
        sys.settrace(self.trace_function)
        try:
            exec(compiled, user_globals)
        except StepLimitReached:
            result["truncated"] = True
        except Exception as e:
            tb = e.__traceback__
            line = None
            while tb is not None:                   # find the last line of the user's code in the traceback
                if tb.tb_frame.f_code.co_filename == USER_FILENAME:
                    line = tb.tb_lineno
                tb = tb.tb_next
            result["error"] = {"type": type(e).__name__, "message": str(e), "line": line}
        finally:
            sys.settrace(None)
            sys.stdout = real_stdout                # ALWAYS restore, even if the user's code crashed

        # 4. Catch any output printed after the last recorded step.
        leftover = self.take_output()
        if leftover and self.steps:
            self.steps[-1]["stdout_delta"] += leftover

        return result


def _no_input(*args, **kwargs):
    raise RuntimeError("input() is not supported yet in Unravel")


def trace(code, max_steps=MAX_STEPS):
    """Trace `code` and return the full trace as a dict."""
    return Tracer(code, max_steps).run()


if __name__ == "__main__":
    if len(sys.argv) > 1:
        with open(sys.argv[1], encoding="utf-8") as f:
            source = f.read()
    else:
        source = sys.stdin.read()
    print(json.dumps(trace(source), indent=2))