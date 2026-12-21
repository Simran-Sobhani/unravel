# Recursive bubble sort (class)
class BubbleSort:
    def __init__(self, array):
        self.array = array
        self.length = len(array)

    def sort(self, n=None):
        if n is None:
            n = self.length
        if n == 1:
            return
        count = 0
        for i in range(n - 1):
            if self.array[i] > self.array[i + 1]:
                self.array[i], self.array[i + 1] = self.array[i + 1], self.array[i]
                count = count + 1
        if count == 0:
            return
        self.sort(n - 1)


def main():
    array = [64, 34, 25, 12, 22, 11, 90]
    sorter = BubbleSort(array)
    sorter.sort()
    print("Sorted:", array)


main()
