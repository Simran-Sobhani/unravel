import sys
import io

steps = []
buffer = io.StringIO()

def tracer(frame, event, arg):
    if frame.f_code.co_filename == "<user_code>":
        steps.append({
            "line": frame.f_lineno,
            "event": event,
            "locals": dict(frame.f_locals),
            "stdout": buffer.getvalue(),      # everything printed so far
        })
    return tracer

code = "x = 5\ny = x * 2\nprint(y)"

real_stdout = sys.stdout
sys.stdout = buffer          # print() now writes into the buffer
sys.settrace(tracer)
try:
    exec(compile(code, "<user_code>", "exec"), {})
finally:
    sys.settrace(None)
    sys.stdout = real_stdout  # ALWAYS restore, even if the user's code crashes

for s in steps:
    print(s)
