export interface AssessmentQuestionSeed {
  text: string;
  category:
    | "base_case"
    | "recursive_call"
    | "call_stack"
    | "return_values"
    | "execution_tracing"
    | "infinite_recursion"
    | "recursion_tree"
    | "time_complexity"
    | "space_complexity"
    | "recursive_algorithms";
  difficulty: "easy" | "medium" | "hard";
  learningOutcome: string;
  misconception: string | null;
  explanation: string;
  options: { text: string; isCorrect: boolean; order: number }[];
}

export const assessmentQuestions: AssessmentQuestionSeed[] = [
  {
    text: "What is the purpose of a base case in a recursive function?",
    category: "base_case",
    difficulty: "easy",
    learningOutcome: "Identify the purpose of the base case in a recursive function",
    misconception: "Believing the base case is just an optional performance optimization rather than required for termination",
    explanation:
      "The base case provides a condition under which the function returns a result directly, without recursing further. Without it, the function would call itself indefinitely and never terminate.",
    options: [
      { text: "It stops the function from calling itself indefinitely by providing a case that returns a direct answer", isCorrect: true, order: 0 },
      { text: "It makes the function run faster by skipping unnecessary calculations", isCorrect: false, order: 1 },
      { text: "It is an optional optimization that can be removed if the function already works correctly", isCorrect: false, order: 2 },
      { text: "It tells Python how much memory to allocate for the recursive calls in advance", isCorrect: false, order: 3 },
    ],
  },
  {
    text: "Consider this function:\n\ndef mystery(n):\n    if n > 0:\n        return mystery(n - 1)\n    return 0\n\nWhat happens when mystery(-5) is called?",
    category: "base_case",
    difficulty: "medium",
    learningOutcome: "Recognize when a base case is unreachable for certain inputs",
    misconception: "Believing a base case written in the code always guarantees termination regardless of the input value",
    explanation:
      "The base case (n > 0 being False) is checked, but since n starts at -5, the condition n > 0 is immediately False, so the function returns 0 right away without ever recursing. (If this question used n = 5 with a wrong comparison growing n, it would never terminate — but with -5 here, the function returns 0 on the very first call.)",
    options: [
      { text: "It returns 0 immediately, because n > 0 is False on the very first call", isCorrect: true, order: 0 },
      { text: "It recurses forever because n never reaches exactly 0 when counting down from a negative number", isCorrect: false, order: 1 },
      { text: "It raises a TypeError because negative numbers cannot be passed to recursive functions", isCorrect: false, order: 2 },
      { text: "It returns -5 unchanged since the recursive case never executes", isCorrect: false, order: 3 },
    ],
  },
  {
    text: "What is the key requirement for a recursive case to eventually lead to a base case?",
    category: "recursive_call",
    difficulty: "medium",
    learningOutcome: "Understand why recursive calls must make progress toward a base case",
    misconception: "Believing any recursive call, regardless of its argument, will eventually terminate",
    explanation:
      "Each recursive call must move the input closer to the base case condition (for example, by decreasing n, shrinking a list, or narrowing a range). If the argument doesn't change in a way that approaches the base case, the recursion never terminates even though a base case exists in the code.",
    options: [
      { text: "Each recursive call must pass an argument that is strictly closer to satisfying the base case condition", isCorrect: true, order: 0 },
      { text: "Each recursive call must use a smaller function name to indicate it is getting closer to finishing", isCorrect: false, order: 1 },
      { text: "Each recursive call must occur inside a loop so Python can count down automatically", isCorrect: false, order: 2 },
      { text: "Each recursive call must return a smaller number than the previous call, regardless of what the function computes", isCorrect: false, order: 3 },
    ],
  },
  {
    text: "def add_up(n):\n    if n == 0:\n        return 0\n    return add_up(n - 1)\n\nWhat is wrong with this function if the goal is to compute 1 + 2 + ... + n?",
    category: "recursive_call",
    difficulty: "medium",
    learningOutcome: "Identify a missing combination step in a recursive case",
    misconception: "Believing calling the recursive function is sufficient to perform the combination step automatically",
    explanation:
      "The recursive case calls add_up(n - 1) but never adds n to its result — it just returns the recursive call's value unchanged. The correct recursive case needs 'return n + add_up(n - 1)' to actually accumulate the sum.",
    options: [
      { text: "It never adds n to the result of the recursive call, so it always returns 0 regardless of n", isCorrect: true, order: 0 },
      { text: "The base case should be n == 1 instead of n == 0", isCorrect: false, order: 1 },
      { text: "The function will cause infinite recursion because n never reaches 0", isCorrect: false, order: 2 },
      { text: "Nothing is wrong — the function correctly computes 1 + 2 + ... + n", isCorrect: false, order: 3 },
    ],
  },
  {
    text: "What does each stack frame store when a recursive function is called?",
    category: "call_stack",
    difficulty: "easy",
    learningOutcome: "Describe what information a stack frame holds",
    misconception: "Believing all recursive calls share one set of variables rather than each having its own",
    explanation:
      "Each stack frame holds that specific call's own parameters, local variables, and a record of where to resume execution in the caller once it returns. Frames are independent of each other, even for calls to the same function.",
    options: [
      { text: "That call's own parameters and local variables, plus where to resume execution in the caller", isCorrect: true, order: 0 },
      { text: "A single shared copy of all variables used across every recursive call of that function", isCorrect: false, order: 1 },
      { text: "Only the function's name, with no information about variables", isCorrect: false, order: 2 },
      { text: "The entire source code of the function being called", isCorrect: false, order: 3 },
    ],
  },
  {
    text: "At the moment factorial(0) is about to return inside the call chain factorial(4) -> factorial(3) -> factorial(2) -> factorial(1) -> factorial(0), how many stack frames for `factorial` are currently on the call stack?",
    category: "call_stack",
    difficulty: "medium",
    learningOutcome: "Count active stack frames at the deepest point of a recursive call chain",
    misconception: "Believing earlier calls finish and are removed before the deepest call is made",
    explanation:
      "All five calls (factorial(4) through factorial(0)) are still active and on the stack at this point, because none of them has returned yet — factorial(4) is waiting on factorial(3), which is waiting on factorial(2), and so on, all the way down to factorial(0).",
    options: [
      { text: "5 — one frame for each of factorial(4), factorial(3), factorial(2), factorial(1), and factorial(0)", isCorrect: true, order: 0 },
      { text: "1 — only factorial(0) is on the stack since the earlier calls already finished", isCorrect: false, order: 1 },
      { text: "4 — factorial(4) has already returned by the time factorial(0) is reached", isCorrect: false, order: 2 },
      { text: "0 — stack frames are only created after a function returns, not while it's running", isCorrect: false, order: 3 },
    ],
  },
  {
    text: "What return value does this function produce for list_sum([3, 5])?\n\ndef list_sum(nums):\n    if not nums:\n        return 0\n    return nums[0] + list_sum(nums[1:])",
    category: "return_values",
    difficulty: "easy",
    learningOutcome: "Trace how return values combine across recursive calls",
    misconception: "Believing only the final (deepest) call's return value matters for the overall result",
    explanation:
      "list_sum([3,5]) = 3 + list_sum([5]) = 3 + (5 + list_sum([])) = 3 + (5 + 0) = 8. Each call's return value is combined with the current element as the stack unwinds.",
    options: [
      { text: "8", isCorrect: true, order: 0 },
      { text: "0, because the base case is the last thing to execute and overwrites earlier values", isCorrect: false, order: 1 },
      { text: "5, because only the last element processed is returned", isCorrect: false, order: 2 },
      { text: "[3, 5], because the function returns the list unchanged", isCorrect: false, order: 3 },
    ],
  },
  {
    text: "A student writes: `def get_max(nums): if len(nums) == 1: return nums[0]; get_max(nums[1:])` (missing `return` before the recursive call on the last line). What happens when get_max([1, 7, 3]) is called?",
    category: "return_values",
    difficulty: "hard",
    learningOutcome: "Recognize that a recursive call without 'return' discards its result",
    misconception: "Believing a recursive call's result is automatically returned even without an explicit return statement",
    explanation:
      "Without 'return' before the recursive call, the function body falls through and implicitly returns None after executing get_max(nums[1:]) — the recursive call's result is computed but discarded, so the overall function returns None instead of the maximum value.",
    options: [
      { text: "It returns None, because the result of the recursive call is never actually returned by the outer call", isCorrect: true, order: 0 },
      { text: "It returns 7, because Python automatically returns the last expression evaluated in a function", isCorrect: false, order: 1 },
      { text: "It raises a SyntaxError because the recursive call has no return statement", isCorrect: false, order: 2 },
      { text: "It works correctly and returns 7, since the recursion still happens either way", isCorrect: false, order: 3 },
    ],
  },
  {
    text: "Trace through this function call by call: countdown(2) where countdown(n) prints n then calls countdown(n-1) if n > 0. What is printed, in order?",
    category: "execution_tracing",
    difficulty: "easy",
    learningOutcome: "Trace the order of operations in head-position recursive printing",
    misconception: "Confusing the order calls are made in with the order a function's statements execute relative to the recursive call",
    explanation:
      "Since the print happens before the recursive call, each call prints its own n immediately, in the order the calls are made: countdown(2) prints 2, then calls countdown(1) which prints 1, then calls countdown(0) which prints 0.",
    options: [
      { text: "2, 1, 0", isCorrect: true, order: 0 },
      { text: "0, 1, 2", isCorrect: false, order: 1 },
      { text: "2, 1", isCorrect: false, order: 2 },
      { text: "0, 2", isCorrect: false, order: 3 },
    ],
  },
  {
    text: "def mystery(n):\n    if n == 0:\n        return\n    mystery(n - 1)\n    print(n)\n\nWhat does mystery(3) print, in order?",
    category: "execution_tracing",
    difficulty: "medium",
    learningOutcome: "Trace head-position recursion where work happens during the unwind",
    misconception: "Believing print statements always execute in the order calls are made, regardless of their position relative to the recursive call",
    explanation:
      "Because print(n) happens AFTER the recursive call, each call's print only runs once its recursive call has fully returned — so the deepest call's print happens first as the stack unwinds, printing 1, 2, 3 in that order.",
    options: [
      { text: "1, 2, 3", isCorrect: true, order: 0 },
      { text: "3, 2, 1", isCorrect: false, order: 1 },
      { text: "3, 2, 1, 0", isCorrect: false, order: 2 },
      { text: "Nothing is printed because the function only returns, it never calls print before returning", isCorrect: false, order: 3 },
    ],
  },
  {
    text: "What will this function do when called as infinite_fn(1)?\n\ndef infinite_fn(n):\n    if n == 100:\n        return n\n    return infinite_fn(n + 1) if n < 50 else infinite_fn(n - 1)",
    category: "infinite_recursion",
    difficulty: "hard",
    learningOutcome: "Recognize infinite recursion caused by oscillating arguments that never reach the base case",
    misconception: "Assuming the presence of a base case in the code guarantees the function will terminate",
    explanation:
      "For n < 50, it increments; but once n reaches 50 or above (and isn't exactly 100), it DECREMENTS back down, which will eventually bring n below 50 again, causing it to increment again — n oscillates around the 50 boundary and never reaches exactly 100, so this recurses until it hits a RecursionError. Having a base case in the code does not guarantee it is reachable.",
    options: [
      { text: "It will raise a RecursionError, because n oscillates around 50 and never actually reaches 100", isCorrect: true, order: 0 },
      { text: "It will return 100, since the base case n == 100 will eventually be reached by incrementing from 1", isCorrect: false, order: 1 },
      { text: "It will return 50 immediately once n first reaches that value", isCorrect: false, order: 2 },
      { text: "It will raise a TypeError because the function has two different return expressions", isCorrect: false, order: 3 },
    ],
  },
  {
    text: "Which of these function definitions is guaranteed to cause infinite recursion for any positive integer input n?",
    category: "infinite_recursion",
    difficulty: "medium",
    learningOutcome: "Identify a recursive case that never approaches the base case",
    misconception: "Believing a base case being present anywhere in the function body is sufficient for termination",
    explanation:
      "`def f(n): return 0 if n == 0 else f(n + 1)` increases n away from the base case (n == 0) instead of decreasing toward it, so for any positive starting n, it will never reach exactly 0 — it recurses forever (until RecursionError), even though a base case is written in the code.",
    options: [
      { text: "def f(n): return 0 if n == 0 else f(n + 1)", isCorrect: true, order: 0 },
      { text: "def f(n): return 0 if n == 0 else f(n - 1)", isCorrect: false, order: 1 },
      { text: "def f(n): return 0 if n <= 0 else f(n - 1)", isCorrect: false, order: 2 },
      { text: "def f(n): return n if n < 2 else f(n // 2)", isCorrect: false, order: 3 },
    ],
  },
  {
    text: "Draw/consider the recursion tree for fib(4) using fib(n) = fib(n-1) + fib(n-2). How many times is fib(1) computed across the entire tree (including as part of fib(2)'s own expansion)?",
    category: "recursion_tree",
    difficulty: "hard",
    learningOutcome: "Count repeated subproblem computations by analyzing a recursion tree",
    misconception: "Assuming each distinct subproblem value is computed only once during naive recursion",
    explanation:
      "Expanding fib(4): fib(3) branch contributes fib(1) twice (once directly, once inside its fib(2)), and the separate fib(2) branch of fib(4) contributes fib(1) once more — fib(1) appears as a leaf 3 times total in fib(4)'s tree.",
    options: [
      { text: "3 times", isCorrect: true, order: 0 },
      { text: "1 time, since fib(1) is a fixed value that only needs to be computed once", isCorrect: false, order: 1 },
      { text: "4 times, matching fib(4)'s argument", isCorrect: false, order: 2 },
      { text: "2 times, once for each top-level recursive call of fib(4)", isCorrect: false, order: 3 },
    ],
  },
  {
    text: "A function's recursion tree has branching factor 2 (each call makes 2 recursive calls) and depth n, with no repeated subproblems being pruned or cached. Roughly how many total calls does it make?",
    category: "recursion_tree",
    difficulty: "medium",
    learningOutcome: "Relate recursion tree shape (branching factor and depth) to total call count",
    misconception: "Believing total call count grows linearly with depth regardless of branching factor",
    explanation:
      "A tree with branching factor b and depth n has on the order of b^n total nodes. With b=2, this is O(2^n) — exponential, not linear, growth with n.",
    options: [
      { text: "Roughly 2^n calls — exponential growth in n", isCorrect: true, order: 0 },
      { text: "Roughly 2n calls — linear growth in n", isCorrect: false, order: 1 },
      { text: "Roughly n^2 calls — quadratic growth in n", isCorrect: false, order: 2 },
      { text: "Exactly n calls, the same as a branching factor of 1", isCorrect: false, order: 3 },
    ],
  },
  {
    text: "What is the time complexity of the naive recursive Fibonacci function fib(n) = fib(n-1) + fib(n-2) (with no memoization)?",
    category: "time_complexity",
    difficulty: "medium",
    learningOutcome: "State the time complexity of unmemoized tree recursion with overlapping subproblems",
    misconception: "Believing fib(n) is O(n) because the Fibonacci sequence itself only has n distinct values",
    explanation:
      "Although there are only n distinct Fibonacci values, naive recursion recomputes many of them repeatedly across different branches of the recursion tree, resulting in roughly O(2^n) total calls — exponential time, not linear.",
    options: [
      { text: "O(2^n) — exponential, due to repeated recomputation of overlapping subproblems", isCorrect: true, order: 0 },
      { text: "O(n) — linear, since there are only n distinct Fibonacci values to compute", isCorrect: false, order: 1 },
      { text: "O(log n) — logarithmic, since the recursion branches", isCorrect: false, order: 2 },
      { text: "O(1) — constant, since each call does very little work", isCorrect: false, order: 3 },
    ],
  },
  {
    text: "Naive recursive fib(30) takes noticeably long to run, while an iterative or memoized version computing the same value is nearly instant. What does this primarily illustrate?",
    category: "time_complexity",
    difficulty: "hard",
    learningOutcome: "Connect repeated subproblem computation to real-world performance differences",
    misconception: "Believing recursion is inherently slow as a language feature, rather than this specific algorithm's overlapping-subproblem structure being the cause",
    explanation:
      "The slowness is not caused by recursion itself, but by this specific algorithm recomputing the same overlapping subproblems exponentially many times. Memoizing (or writing it iteratively with a cache) eliminates the repeated work while still being just as 'recursive' in structure for the memoized version.",
    options: [
      { text: "The exponential blow-up comes from repeatedly recomputing the same overlapping subproblems, not from recursion being inherently slow", isCorrect: true, order: 0 },
      { text: "Recursive function calls are always slower than loop iterations in Python, regardless of the algorithm", isCorrect: false, order: 1 },
      { text: "Python cannot handle numbers as large as fib(30), causing it to slow down", isCorrect: false, order: 2 },
      { text: "The stack frames for fib(30) use so much memory that the computer has to swap to disk", isCorrect: false, order: 3 },
    ],
  },
  {
    text: "What primarily determines the space complexity (stack memory usage) of a recursive function?",
    category: "space_complexity",
    difficulty: "medium",
    learningOutcome: "Identify maximum recursion depth as the driver of space complexity",
    misconception: "Believing space complexity is determined by the total number of calls made rather than the maximum depth reached at any one time",
    explanation:
      "Space complexity for recursion is driven by the maximum number of stack frames alive at once — i.e. the maximum recursion depth — not by the total number of calls made over the whole execution, since earlier calls can return and free their frames before later calls happen.",
    options: [
      { text: "The maximum recursion depth reached at any single point during execution", isCorrect: true, order: 0 },
      { text: "The total number of calls made across the entire execution, from start to finish", isCorrect: false, order: 1 },
      { text: "The number of base cases defined in the function", isCorrect: false, order: 2 },
      { text: "The size of the return value produced by the outermost call", isCorrect: false, order: 3 },
    ],
  },
  {
    text: "Naive recursive fib(30) makes on the order of a million total calls (O(2^n) time) but does NOT cause a RecursionError. Why not?",
    category: "space_complexity",
    difficulty: "hard",
    learningOutcome: "Distinguish total call count (time) from maximum simultaneous stack depth (space)",
    misconception: "Believing a huge total number of calls must also mean a huge number of stack frames exist simultaneously",
    explanation:
      "Even though fib(30) makes an enormous total number of calls, the stack only ever holds one path from the root down to whichever leaf is currently being computed — at most about 30 frames at once — because left-branch calls fully return and get popped before right-branch calls are made.",
    options: [
      { text: "The stack never holds more than about 30 frames at once, since calls finish and are popped before siblings are explored, so maximum depth stays small even though total call count is huge", isCorrect: true, order: 0 },
      { text: "Python automatically increases the recursion limit whenever a function makes more than a million calls", isCorrect: false, order: 1 },
      { text: "fib only uses the call stack for its first few calls and switches to a loop internally after that", isCorrect: false, order: 2 },
      { text: "RecursionError only occurs for linear recursion, never for tree recursion", isCorrect: false, order: 3 },
    ],
  },
  {
    text: "How many total moves does the recursive Tower of Hanoi solution require for n = 4 disks?",
    category: "recursive_algorithms",
    difficulty: "easy",
    learningOutcome: "Apply the 2^n - 1 move-count formula for Tower of Hanoi",
    misconception: "Believing the number of moves grows linearly with the number of disks",
    explanation: "Tower of Hanoi requires exactly 2^n - 1 moves for n disks. For n = 4, this is 2^4 - 1 = 15 moves.",
    options: [
      { text: "15", isCorrect: true, order: 0 },
      { text: "8", isCorrect: false, order: 1 },
      { text: "4", isCorrect: false, order: 2 },
      { text: "16", isCorrect: false, order: 3 },
    ],
  },
  {
    text: "What distinguishes 'linear recursion' from 'tree recursion'?",
    category: "recursive_algorithms",
    difficulty: "easy",
    learningOutcome: "Differentiate linear recursion from tree recursion by call structure",
    misconception: "Believing the distinction refers to time complexity (linear vs exponential) rather than the number of recursive calls made per invocation",
    explanation:
      "Linear recursion means each call makes at most one further recursive call (e.g. factorial), forming a straight chain. Tree recursion means a call can make more than one recursive call (e.g. naive Fibonacci's two calls per invocation), causing the calls to branch like a tree.",
    options: [
      { text: "Linear recursion makes at most one recursive call per invocation; tree recursion makes more than one, causing branching", isCorrect: true, order: 0 },
      { text: "Linear recursion always runs in O(n) time; tree recursion always runs in O(n^2) time", isCorrect: false, order: 1 },
      { text: "Linear recursion uses loops internally; tree recursion does not", isCorrect: false, order: 2 },
      { text: "Linear recursion can only be used on lists; tree recursion can only be used on numbers", isCorrect: false, order: 3 },
    ],
  },
];
