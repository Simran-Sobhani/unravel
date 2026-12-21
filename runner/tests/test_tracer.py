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