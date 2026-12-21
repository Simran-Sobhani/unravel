def fibonacci(n, memo):
    if n in memo:
        return memo[n]
    memo[n] = fibonacci(n - 1, memo) + fibonacci(n - 2, memo)
    return memo[n]

cache = {0: 0, 1: 1}
result = fibonacci(4, cache)
print(f"fib(4) = {result}")
