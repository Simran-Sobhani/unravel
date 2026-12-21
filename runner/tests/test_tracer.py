import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from tracer import trace  # noqa: E402


def final_output(result):
    return "".join(step["stdout_delta"] for step in result["steps"])


def locals_at(step, frame_index=-1):
    return step["stack"][frame_index]["locals"]


def test_simple_assignment():
    result = trace("x = 5\ny = x * 2\nprint(y)")
    assert result["error"] is None
    last = result["steps"][-1]
    assert locals_at(last)["x"] == {"kind": "prim", "type": "int", "value": 5}
    assert locals_at(last)["y"]["value"] == 10
    assert final_output(result) == "10\n"


def test_hides_python_internals():
    result = trace("x = 1")
    for step in result["steps"]:
        for frame in step["stack"]:
            assert not any(name.startswith("__") for name in frame["locals"])


def test_recursion_builds_call_stack():
    code = (
        "def factorial(n):\n"
        "    if n <= 1:\n"
        "        return 1\n"
        "    return n * factorial(n - 1)\n"
        "\n"
        "print(factorial(3))\n"
    )
    result = trace(code)
    deepest = max(len(step["stack"]) for step in result["steps"])
    assert deepest == 4                       # global + factorial(3) + factorial(2) + factorial(1)
    assert final_output(result) == "6\n"
    returns = [s["return_value"]["value"] for s in result["steps"]
               if s["event"] == "return" and s["func"] == "factorial"]
    assert returns == [1, 2, 6]


def test_shared_list_is_one_heap_object():
    result = trace("a = [1, 2]\nb = a\nb.append(3)")
    last = result["steps"][-1]
    a, b = locals_at(last)["a"], locals_at(last)["b"]
    assert a["kind"] == "ref" and a == b      # both variables point to the same list
    items = last["heap"][a["id"]]["items"]
    assert [i["value"] for i in items] == [1, 2, 3]


def test_linked_list_objects():
    code = (
        "class Node:\n"
        "    def __init__(self, val, next=None):\n"
        "        self.val = val\n"
        "        self.next = next\n"
        "\n"
        "head = Node(1, Node(2))\n"
    )
    result = trace(code)
    last = result["steps"][-1]
    head = last["heap"][locals_at(last)["head"]["id"]]
    assert head["class"] == "Node"
    second = last["heap"][head["attrs"]["next"]["id"]]
    assert second["attrs"]["val"]["value"] == 2


def test_infinite_loop_is_stopped():
    result = trace("while True:\n    pass", max_steps=50)
    assert result["truncated"] is True
    assert len(result["steps"]) == 50


def test_runtime_error_is_recorded():
    result = trace("x = 1\ny = x / 0")
    assert result["error"]["type"] == "ZeroDivisionError"
    assert result["error"]["line"] == 2


def test_syntax_error_is_recorded():
    result = trace("x = = 1")
    assert result["error"]["type"] == "SyntaxError"
    assert result["steps"] == []


def test_trace_is_valid_json():
    result = trace("import math\nx = [1, {'a': (2, 3)}, {4}]\ny = math.inf")
    json.dumps(result)                        # must not raise


def test_frames_list_their_arguments():
    result = trace("def add(a, b):\n    total = a + b\n    return total\n\nadd(1, 2)")
    frame = next(s for s in result["steps"] if s["func"] == "add")["stack"][-1]
    assert frame["args"] == ["a", "b"]


def test_class_bodies_are_not_traced_as_calls():
    result = trace("class Point:\n    x = 0\n\np = Point()")
    assert all(step["func"] != "Point" for step in result["steps"])


def explain_at(result, line):
    return next(s["explain"] for s in result["steps"] if s["line"] == line and "explain" in s)


def test_condition_shows_real_values():
    code = "arr = [4, 2]\nif arr[0] > arr[1]:\n    print('big')\n"
    info = explain_at(trace(code), 2)
    assert info["kind"] == "if"
    assert info["values"] == "4 > 2"
    assert info["result"] is True


def test_swap_is_recognised_with_values():
    code = "arr = [4, 2]\narr[0], arr[1] = arr[1], arr[0]\n"
    info = explain_at(trace(code), 2)
    assert info["kind"] == "swap"
    assert info["names"] == ["arr[0]", "arr[1]"]
    assert info["values"] == ["4", "2"]   # values before the swap


def test_def_and_class_are_described():
    code = "def add(a, b):\n    return a + b\n\nclass Box:\n    def open(self):\n        pass\n"
    result = trace(code)
    assert explain_at(result, 1) == {"kind": "def", "name": "add", "params": ["a", "b"]}
    assert explain_at(result, 4)["methods"] == ["open"]


def test_explaining_never_calls_user_functions():
    code = "calls = []\ndef f():\n    calls.append(1)\n    return True\nif f():\n    pass\nprint(len(calls))\n"
    output = "".join(s["stdout_delta"] for s in trace(code)["steps"])
    assert output == "1\n"   # f() ran once (by the program), not again by the explainer
