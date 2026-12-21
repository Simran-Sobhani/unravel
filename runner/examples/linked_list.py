class Node:
    def __init__(self, val, next=None):
        self.val = val
        self.next = next

head = Node(1, Node(2, Node(3)))
nums = [head.val, head.next.val]
total = 0
for x in nums:
    total += x
print("total:", total)
