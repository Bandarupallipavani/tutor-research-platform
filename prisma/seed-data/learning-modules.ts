export interface LearningModuleSeed {
  order: number;
  slug: string;
  title: string;
  summary: string;
  content: string;
  pythonCode: string | null;
  executionTrace: string | null;
  commonMistakes: string[];
  practiceExercises: { prompt: string; solutionHint: string }[];
}

export const learningModules: LearningModuleSeed[] = [
  {
    order: 1,
    slug: "introduction-to-recursion",
    title: "Introduction to Recursion",
    summary: "Recursion is a technique where a function solves a problem by calling itself on smaller instances of the same problem.",
    content: `Recursion is a problem-solving technique in which a function calls itself to solve smaller instances of the
same problem, until the instances become simple enough to solve directly. Every recursive solution needs two
ingredients: a way to break the problem into a smaller version of itself, and a point at which the problem is small
enough to answer immediately without further recursion.

Think of looking up a word in a paper dictionary by repeatedly opening to the middle of the remaining pages: each
step is the "same" task (find the word in this range of pages) applied to a smaller range, until the range is a
single page. Recursion in code works the same way — a function expresses "solve the big problem" in terms of "solve
a smaller version of the same problem," and trusts that smaller call to work correctly (this trust is sometimes
called the "recursive leap of faith").

Recursion is not a separate kind of computation from loops — anything written recursively can also be written
iteratively, and vice versa (see the "Recursion vs Iteration" module). It is, instead, a different way of
*organizing* a solution, and for problems that are naturally self-similar (traversing nested structures, dividing
a range in half, exploring branching possibilities), it is often the clearer and more natural fit.`,
    pythonCode: `def countdown(n):
    print(n)
    if n > 0:
        countdown(n - 1)

countdown(3)
# prints: 3  2  1  0`,
    executionTrace: `countdown(3) prints 3, then calls countdown(2)
  countdown(2) prints 2, then calls countdown(1)
    countdown(1) prints 1, then calls countdown(0)
      countdown(0) prints 0, then n > 0 is False, so it returns without recursing
    countdown(1) returns
  countdown(2) returns
countdown(3) returns`,
    commonMistakes: [
      "Assuming recursion is a completely different kind of computation from loops, rather than an alternative way to organize the same kind of solution.",
      "Writing a recursive function with no way for the input to ever reach a stopping point.",
      "Trying to mentally track every nested call at once instead of trusting that the smaller call 'just works' (the recursive leap of faith).",
    ],
    practiceExercises: [
      {
        prompt: "Write a recursive function countup(n) that prints the numbers from 1 to n in increasing order.",
        solutionHint: "Call countup(n - 1) BEFORE printing n, so the printing happens on the way back up from the smallest call.",
      },
    ],
  },
  {
    order: 2,
    slug: "recursive-functions",
    title: "Recursive Functions",
    summary: "A recursive function is any function that calls itself, directly or indirectly, as part of its own definition.",
    content: `A recursive function is a function whose body contains a call to itself. In Python, this is possible because a
function's name is bound in its enclosing scope before the body finishes executing, so by the time the function
actually runs, its own name already refers to itself.

Every well-formed recursive function needs three things: one or more **base cases** that return a result directly
without recursing, one or more **recursive cases** that call the function again on a smaller or simpler input, and
a guarantee that repeated recursive calls actually make progress toward a base case (otherwise the recursion never
terminates).

It helps to think of a recursive function's definition the same way you would define it mathematically: "the answer
for n is built from the answer for a smaller value, except for the smallest values, which are defined directly."
Writing out that sentence in words, for your specific problem, before writing any code, is one of the most reliable
ways to design a correct recursive function.`,
    pythonCode: `def sum_to(n):
    """Returns 1 + 2 + ... + n for n >= 0."""
    if n == 0:
        return 0               # base case
    return n + sum_to(n - 1)   # recursive case`,
    executionTrace: `sum_to(3)
  -> 3 + sum_to(2)
       -> 2 + sum_to(1)
            -> 1 + sum_to(0)
                 -> 0                (base case)
            -> 1 + 0 = 1
       -> 2 + 1 = 3
  -> 3 + 3 = 6
sum_to(3) returns 6`,
    commonMistakes: [
      "Forgetting that the function must actually be invoked by name inside its own body — copy-pasting similar logic instead of truly recursing.",
      "Returning the result of the recursive call without combining it with the current step's work (e.g. writing `return sum_to(n - 1)` and forgetting the `+ n`).",
      "Not handling negative or otherwise invalid inputs, so the 'smaller input' never reaches the base case.",
    ],
    practiceExercises: [
      {
        prompt: "Write a recursive function count_digits(n) that returns how many digits a non-negative integer n has.",
        solutionHint: "Base case: n < 10 has 1 digit. Recursive case: 1 + count_digits(n // 10).",
      },
      {
        prompt: "Write a recursive function is_palindrome(s) that returns True if the string s reads the same forwards and backwards.",
        solutionHint: "Base case: strings of length 0 or 1 are palindromes. Recursive case: first and last characters match AND the middle substring is a palindrome.",
      },
    ],
  },
  {
    order: 3,
    slug: "base-cases",
    title: "Base Cases",
    summary: "The base case is the condition under which a recursive function stops calling itself and returns a direct answer.",
    content: `The base case is the simplest version of the problem — one small enough that the answer can be stated directly,
without any further recursive calls. It is the thing that makes recursion terminate instead of calling itself
forever.

A function can have more than one base case. For example, a Fibonacci function typically treats both 0 and 1 as
base cases, since both have known values that aren't defined in terms of smaller Fibonacci numbers. What matters is
that *every* possible input, if you keep shrinking it the way the recursive case does, eventually lands on one of
the base cases.

A good way to find the base case is to ask: "what is the smallest or simplest input this function could ever
receive, for which I can state the answer without needing to call the function again?" Get that case exactly right
first — an off-by-one error in the base case (e.g. checking 'n == 1' when 'n == 0' is actually reachable) is one of
the most common sources of recursion bugs.`,
    pythonCode: `def factorial(n):
    if n == 0:          # base case
        return 1
    return n * factorial(n - 1)   # recursive case`,
    executionTrace: `factorial(0) hits the base case immediately and returns 1 without any further recursive calls.
factorial(3) recurses down to factorial(0), which returns 1, and the multiplications unwind back up:
1 -> 1*1=1 -> 2*1=2 -> 3*2=6`,
    commonMistakes: [
      "Omitting the base case entirely, so the function recurses forever (until the program crashes with a stack overflow).",
      "Writing a base case that is never actually reached because the recursive case doesn't shrink the input toward it.",
      "Getting the base case boundary wrong by one (e.g. using n == 1 instead of n == 0 for factorial, which would make factorial(0) recurse into negative numbers).",
    ],
    practiceExercises: [
      {
        prompt: "What should the base case be for a recursive function that computes the length of a Python list using only indexing and recursion (no len())?",
        solutionHint: "An empty list (or an index that has gone past the last element) is the base case, with length 0.",
      },
    ],
  },
  {
    order: 4,
    slug: "recursive-cases",
    title: "Recursive Cases",
    summary: "The recursive case is the part of a function that calls itself again on a smaller version of the problem.",
    content: `The recursive case defines how to solve the current problem in terms of the solution to a smaller problem of
the same kind. It does two things at once: it makes a recursive call on a reduced input, and it combines that
call's result with whatever work belongs to the current step (for example, multiplying by n in factorial, or
adding n in a summation).

A function can have more than one recursive case — binary tree traversal, for instance, typically recurses into
both a left and a right subtree. What all recursive cases share is that the argument passed to the recursive call
must represent genuine progress toward a base case; otherwise the function will never terminate.

It's useful to separate two different questions when designing a recursive case: "what smaller input do I recurse
on?" and "what do I do with the result once I get it back?" Beginners often get the first part right but forget
the second — calling the function recursively but not using its return value to build the final answer.`,
    pythonCode: `def list_sum(nums):
    if not nums:                     # base case: empty list
        return 0
    return nums[0] + list_sum(nums[1:])   # recursive case`,
    executionTrace: `list_sum([4, 2, 1])
  -> 4 + list_sum([2, 1])
       -> 2 + list_sum([1])
            -> 1 + list_sum([])
                 -> 0
            -> 1 + 0 = 1
       -> 2 + 1 = 3
  -> 4 + 3 = 7`,
    commonMistakes: [
      "Passing the same, unreduced input to the recursive call instead of a smaller one.",
      "Ignoring the return value of the recursive call (e.g. just writing `list_sum(nums[1:])` on its own line and forgetting to add `nums[0]`).",
      "Doing the 'combine' step before making sure the recursive call itself is correct, making bugs hard to isolate.",
    ],
    practiceExercises: [
      {
        prompt: "Write the recursive case for a function max_of_list(nums) that returns the largest number in a non-empty list.",
        solutionHint: "Compare nums[0] to max_of_list(nums[1:]) and return whichever is larger.",
      },
    ],
  },
  {
    order: 5,
    slug: "call-stack",
    title: "The Call Stack",
    summary: "The call stack is the data structure the language runtime uses to keep track of active function calls, including recursive ones.",
    content: `Every time a function is called — recursively or not — the runtime pushes a new entry onto the **call stack**
to remember where to return to and what that call's local variables are. When the function returns, its entry is
popped off the stack, and execution resumes in the caller, at the point right after the call.

Recursion makes the call stack especially visible, because a recursive function calls itself before its earlier
call has finished — so the stack temporarily holds many entries for the *same* function, each representing a
different, still-in-progress call with its own local variables (including its own copy of the parameter n).

The call stack has a limited size. Python's default recursion limit (checked via 'sys.getrecursionlimit()', around
1000 by default) exists specifically because unbounded recursion would otherwise keep growing the stack until it
exhausts memory — at which point Python raises a 'RecursionError' ("maximum recursion depth exceeded") rather than
crashing silently.`,
    pythonCode: `import sys
print(sys.getrecursionlimit())  # typically 1000

def infinite(n):
    return infinite(n + 1)   # no base case — never stops

# infinite(0) eventually raises:
# RecursionError: maximum recursion depth exceeded`,
    executionTrace: `Calling factorial(3) pushes: factorial(3) -> factorial(2) -> factorial(1) -> factorial(0).
At the deepest point, the stack holds 4 frames at once, each with its own value of n (3, 2, 1, 0).
As factorial(0) returns 1, its frame is popped, and factorial(1) resumes with that return value, and so on
until all four frames have been popped and the original call returns 6.`,
    commonMistakes: [
      "Believing all recursive calls happen 'at the same time' rather than understanding that each call's frame sits on the stack until that specific call returns.",
      "Writing recursion deep enough (e.g. over list of 10,000+ items processed one at a time) to hit Python's recursion limit and being surprised by a RecursionError.",
      "Assuming Python automatically converts deep recursion into an efficient loop the way some other languages optimize tail calls (it does not — see the Tail Recursion module).",
    ],
    practiceExercises: [
      {
        prompt: "Predict how many stack frames exist at the deepest point when sum_to(5) (see the 'Recursive Functions' module) is called, and why.",
        solutionHint: "6 frames: sum_to(5), sum_to(4), sum_to(3), sum_to(2), sum_to(1), sum_to(0) are all simultaneously on the stack right before the base case returns.",
      },
    ],
  },
  {
    order: 6,
    slug: "stack-frames",
    title: "Stack Frames",
    summary: "A stack frame is the chunk of memory holding one function call's local variables, parameters, and return address.",
    content: `A **stack frame** (sometimes called an "activation record") is the unit of memory the call stack is made of: one
frame per active function call. Each frame stores that call's parameters and local variables, and a record of
where execution should resume once the call returns.

In recursion, every recursive call gets its own, completely separate frame — even though it's "the same function,"
each call's frame has its own independent copy of n (or whatever the parameter is named). Changing n inside one
call's frame has no effect on any other call's frame; this is exactly why recursive calls don't interfere with
each other's state.

When a function returns, its frame is popped and destroyed — any local variables it held are gone, except for
whatever value it returned, which gets handed back to the specific line in the caller's frame that made the call.`,
    pythonCode: `def describe_call(n, depth=0):
    print("  " * depth + f"frame: n={n}")
    if n == 0:
        return 0
    result = describe_call(n - 1, depth + 1)
    print("  " * depth + f"n={n} resuming, got {result} back")
    return result + n

describe_call(3)`,
    executionTrace: `frame: n=3
  frame: n=2
    frame: n=1
      frame: n=0
    n=1 resuming, got 0 back
  n=2 resuming, got 1 back
n=3 resuming, got 3 back
Each indentation level is a distinct stack frame with its own n, alive only while that call is in progress.`,
    commonMistakes: [
      "Thinking a variable named n is 'shared' across recursive calls, when in fact each frame has its own independent n.",
      "Not realizing that a frame's local variables disappear once that call returns — code after the recursive call in a frame can't see variables created inside the call it made.",
      "Confusing the frame being 'popped' (destroyed) with the function's return value being lost — the return value lives on in the caller's expression, even though the frame itself is gone.",
    ],
    practiceExercises: [
      {
        prompt: "In the describe_call example, explain why two different calls can both have a local variable named n without conflicting.",
        solutionHint: "Each call gets its own stack frame, and each frame has its own storage for n — they are different memory locations that happen to share a name.",
      },
    ],
  },
  {
    order: 7,
    slug: "recursion-tree",
    title: "Recursion Tree",
    summary: "A recursion tree is a diagram showing every recursive call made by a function, with each call as a node and each call-to-call relationship as an edge.",
    content: `For recursive functions that make more than one recursive call per invocation (like naive Fibonacci, which calls
itself twice), it helps to draw a **recursion tree**: each node represents one call to the function (labeled with
its argument), and its children are the recursive calls that call makes.

A recursion tree makes several things visible at a glance: how deep the recursion goes (the tree's height), how
many total calls are made (the number of nodes), and — crucially — whether the same subproblem is being
recomputed multiple times in different branches (a sign that memoization or dynamic programming could help).

For a function like factorial, which makes exactly one recursive call per invocation, the recursion "tree" is just
a straight line (a degenerate tree with one child per node) — this is called **linear recursion**. For a function
like naive Fibonacci, which makes two calls per invocation, the tree branches, and the number of nodes grows
exponentially with the input size — this is **tree recursion**.`,
    pythonCode: `def fib(n):
    if n <= 1:
        return n
    return fib(n - 1) + fib(n - 2)`,
    executionTrace: `Recursion tree for fib(4):
fib(4)
├── fib(3)
│   ├── fib(2)
│   │   ├── fib(1) -> 1
│   │   └── fib(0) -> 0
│   └── fib(1) -> 1
└── fib(2)
    ├── fib(1) -> 1
    └── fib(0) -> 0
Notice fib(2) is computed twice, in two different branches — this duplicated work is why naive recursive
Fibonacci is exponential time (see the Time Complexity module).`,
    commonMistakes: [
      "Assuming every recursive function's call pattern is a straight line (linear), when functions that recurse more than once per call branch into a tree.",
      "Not noticing that the same subproblem (e.g. fib(2)) can appear in multiple branches and be recomputed from scratch each time.",
      "Confusing the recursion tree's height (the longest path, related to stack depth) with its total number of nodes (related to total work done).",
    ],
    practiceExercises: [
      {
        prompt: "Draw the recursion tree for fib(5) and count how many times fib(1) is computed in total.",
        solutionHint: "fib(5)'s tree contains fib(1) as a leaf 5 times — each duplicate is wasted recomputation.",
      },
    ],
  },
  {
    order: 8,
    slug: "direct-recursion",
    title: "Direct Recursion",
    summary: "Direct recursion is when a function calls itself by name, directly, within its own body.",
    content: `**Direct recursion** is the straightforward case: a function's body contains a call to that exact same function.
Every example so far in this module (factorial, sum_to, fib) has been direct recursion — the function literally
names itself in its own definition.

Direct recursion is easy to recognize just by reading a single function's source code: you can see the
self-reference right there in the body. This makes it easier to reason about and easier to debug than its
counterpart, indirect recursion, where the self-reference is spread across multiple functions.`,
    pythonCode: `def is_even(n):
    if n == 0:
        return True
    return is_odd(n - 1)     # calls a DIFFERENT function — not direct recursion, see below

def factorial(n):            # this one IS direct recursion
    if n == 0:
        return 1
    return n * factorial(n - 1)   # calls itself, by name, directly`,
    executionTrace: null,
    commonMistakes: [
      "Labeling any recursive-looking code as 'direct recursion' without checking whether the function actually calls itself by its own name versus calling a different function.",
      "Missing that helper functions called inside a recursive function (that are NOT part of the recursive chain) don't make the recursion 'indirect' — only mutual self-reference does.",
    ],
    practiceExercises: [
      {
        prompt: "Is the sum_to function from the 'Recursive Functions' module an example of direct or indirect recursion? Justify your answer.",
        solutionHint: "Direct — sum_to calls sum_to by name within its own body, with no other function involved in the cycle.",
      },
    ],
  },
  {
    order: 9,
    slug: "indirect-recursion",
    title: "Indirect Recursion",
    summary: "Indirect (mutual) recursion is when two or more functions call each other in a cycle, so that each one is recursive only through the others.",
    content: `**Indirect recursion** (also called **mutual recursion**) happens when function A calls function B, and function B
(eventually) calls function A again, forming a cycle across multiple functions rather than a single function
calling itself. No individual function calls itself directly, but the group of functions together is recursive.

A classic textbook example is a pair of functions that determine whether a non-negative integer is even or odd by
alternating: "n is even if n-1 is odd," and "n is odd if n-1 is even." Each function is tiny and doesn't recurse on
its own, but together they recurse, with a base case in each that stops the mutual cycle.

Indirect recursion needs the same ingredients as direct recursion — eventual base cases and guaranteed progress —
but it's easier to accidentally create infinite mutual recursion because the self-reference isn't visible in a
single function's code; you have to trace across functions to see the cycle.`,
    pythonCode: `def is_even(n):
    if n == 0:
        return True
    return is_odd(n - 1)

def is_odd(n):
    if n == 0:
        return False
    return is_even(n - 1)

is_even(4)  # True`,
    executionTrace: `is_even(4) -> is_odd(3) -> is_even(2) -> is_odd(1) -> is_even(0) -> True (base case)
The cycle alternates between the two functions, each call reducing n by 1, until n reaches 0.`,
    commonMistakes: [
      "Not realizing a cycle of functions calling each other is still recursion, and still needs base cases and guaranteed progress.",
      "Forgetting a base case in ONE of the mutually recursive functions, which breaks the whole cycle's termination even if the other function's base case looks fine.",
      "Having trouble tracing execution because the call sequence alternates between different function bodies instead of staying in one.",
    ],
    practiceExercises: [
      {
        prompt: "Trace is_odd(3) step by step using the is_even/is_odd pair above, writing out each call and its eventual return value.",
        solutionHint: "is_odd(3) -> is_even(2) -> is_odd(1) -> is_even(0) -> True, so is_odd(1) -> True, so is_even(2) -> True, so is_odd(3) -> True.",
      },
    ],
  },
  {
    order: 10,
    slug: "tail-recursion",
    title: "Tail Recursion",
    summary: "A recursive call is a tail call when it is the very last operation in a function, with no pending work left to do after it returns.",
    content: `A recursive call is in **tail position** if it is the last thing the function does — its return value is
returned immediately, with no further computation applied to it afterward. A function written so that every
recursive call is a tail call is called **tail recursive**.

Some languages (like Scheme, and some compiled languages with "tail-call optimization") detect tail calls and
reuse the current stack frame instead of pushing a new one, so tail-recursive functions run in constant stack
space no matter how deep the recursion goes. **This is an important caveat for this course: CPython does NOT
perform tail-call optimization.** A tail-recursive function in Python still creates a new stack frame for every
call and is just as subject to 'RecursionError' as any other deep recursion — writing a function in tail-recursive
style does not, by itself, make it more memory-efficient in Python.

The contrast is with functions like 'factorial' as written in the "Base Cases" module, where the recursive call's
result is multiplied by n *after* the call returns — that multiplication is pending work after the call, so it is
NOT in tail position.`,
    pythonCode: `# Tail-recursive style: the recursive call is the very last thing that happens,
# and its result is returned with no further computation applied.
def factorial_tail(n, accumulator=1):
    if n == 0:
        return accumulator
    return factorial_tail(n - 1, accumulator * n)   # tail call: nothing happens after it returns

# Even though this is "tail recursive," Python still pushes a real stack frame
# for every call — this does NOT avoid RecursionError for very large n.`,
    executionTrace: `factorial_tail(4, 1)
  -> factorial_tail(3, 4)
       -> factorial_tail(2, 12)
            -> factorial_tail(1, 24)
                 -> factorial_tail(0, 24)
                      -> returns 24 directly (base case), no further work pending anywhere`,
    commonMistakes: [
      "Believing that writing a function in tail-recursive style automatically avoids stack overflow in Python — it does not, because CPython has no tail-call optimization.",
      "Confusing 'the recursive call appears near the end of the function, textually' with 'the recursive call is in tail position' — a call followed by any further computation (even just `+ n`) is not a tail call.",
      "Thinking all recursive functions can be trivially rewritten to be tail-recursive — this is possible for many functions (often via an accumulator parameter) but not all.",
    ],
    practiceExercises: [
      {
        prompt: "Rewrite the list_sum function from the 'Recursive Cases' module into tail-recursive style using an accumulator parameter.",
        solutionHint: "def list_sum_tail(nums, acc=0): return acc if not nums else list_sum_tail(nums[1:], acc + nums[0])",
      },
    ],
  },
  {
    order: 11,
    slug: "head-recursion",
    title: "Head Recursion",
    summary: "A recursive call is in head position when it happens before any other significant work in the function, so the recursion runs to the base case before any processing occurs.",
    content: `**Head recursion** is roughly the opposite of tail recursion: the recursive call happens near the *beginning* of
the function, before any other significant work, so all the work of the function effectively happens on the way
back up the call stack, after the deepest call has returned, rather than on the way down.

A classic example is printing a sequence in reverse order of how the calls were made: if the recursive call
happens before the print statement, the deepest call's print statement runs first, so numbers get printed in the
order the stack unwinds (smallest-call-first), not the order the calls were made.

Head and tail recursion are about *where in the function body* the recursive call sits relative to other
statements — they describe a function's structure, not a different category of problem. The same underlying
computation can sometimes be written either way, producing different (even reversed) side-effect ordering while
still computing the same final return value.`,
    pythonCode: `def print_ascending(n):
    if n == 0:
        return
    print_ascending(n - 1)   # recursive call happens FIRST (head position relative to the print)
    print(n)                 # this runs only after the recursive call fully returns

print_ascending(3)
# prints: 1  2  3`,
    executionTrace: `print_ascending(3) calls print_ascending(2) before printing anything
  print_ascending(2) calls print_ascending(1) before printing anything
    print_ascending(1) calls print_ascending(0) before printing anything
      print_ascending(0) hits base case, returns immediately
    print_ascending(1) resumes, prints 1
  print_ascending(2) resumes, prints 2
print_ascending(3) resumes, prints 3
Output order: 1, 2, 3 — smallest call's work happens first because it finishes unwinding first.`,
    commonMistakes: [
      "Expecting print statements before a recursive call to run in call order, rather than realizing work placed after the recursive call runs during the unwind, in reverse call order.",
      "Assuming head recursion and tail recursion are mutually exclusive categories for all functions, rather than properties of where specific operations sit relative to the call.",
    ],
    practiceExercises: [
      {
        prompt: "Modify print_ascending so it prints the numbers in descending order (3, 2, 1) instead, changing only the position of the print statement.",
        solutionHint: "Move the print(n) call to BEFORE the recursive call — now it's in head position and the descending print happens on the way down.",
      },
    ],
  },
  {
    order: 12,
    slug: "linear-recursion",
    title: "Linear Recursion",
    summary: "Linear recursion is when a function makes at most one recursive call per invocation, producing a straight chain of calls rather than a branching tree.",
    content: `**Linear recursion** describes functions that make exactly one recursive call per invocation (not counting the
base case, which makes none). Factorial, sum_to, and list_sum from earlier modules are all linear recursive: each
call leads to exactly one further call, forming a straight chain rather than a branching structure.

Because there's only one "thread" of calls, linear recursion is usually the easiest kind to trace by hand, and its
recursion tree (see that module) is just a straight line of height proportional to the input size. The total
number of calls made is also directly proportional to the input (e.g. factorial(n) makes n+1 calls total), which
makes its time complexity straightforward to reason about.

Linear recursion contrasts with **tree recursion**, covered next, where a function makes more than one recursive
call per invocation and the call structure branches outward instead of staying in a single line.`,
    pythonCode: `def factorial(n):      # linear: exactly one recursive call per invocation
    if n == 0:
        return 1
    return n * factorial(n - 1)`,
    executionTrace: `factorial(4) -> factorial(3) -> factorial(2) -> factorial(1) -> factorial(0)
Exactly one call per level, forming a single chain 5 calls long (including the base case).`,
    commonMistakes: [
      "Assuming 'linear recursion' refers to the time complexity being O(n) rather than to the shape of the call structure (one call per invocation) — the two often coincide but describe different things.",
      "Miscounting a function as linear when it actually makes a recursive call inside a loop, which can result in more than one recursive call being triggered per invocation overall.",
    ],
    practiceExercises: [
      {
        prompt: "Is the binary search function (see the 'Binary Search Using Recursion' module) linear or tree recursive? Justify your answer.",
        solutionHint: "Linear — each call to binary search makes exactly one further recursive call (into either the left or right half, never both).",
      },
    ],
  },
  {
    order: 13,
    slug: "tree-recursion",
    title: "Tree Recursion",
    summary: "Tree recursion is when a function makes more than one recursive call per invocation, causing the calls to branch outward like a tree.",
    content: `**Tree recursion** describes functions that make more than one recursive call within a single invocation. The
naive Fibonacci function from the "Recursion Tree" module is the standard example: each call to fib(n) (for n > 1)
makes two further calls, fib(n-1) and fib(n-2), and each of those can again make two more, and so on — the calls
branch outward the way a tree's branches do.

Tree recursion is powerful for naturally branching problems (exploring all subsets of a set, traversing a binary
tree, generating all permutations), but it comes with a cost: the total number of calls can grow exponentially
with the input size, and — as the recursion-tree module showed — the same subproblem can end up being recomputed
many times across different branches, which is often the real source of the inefficiency rather than recursion
itself.

Techniques like memoization (caching results of subproblems already solved) can turn an exponential tree-recursive
solution into a much faster one by eliminating the repeated work, without abandoning the recursive structure.`,
    pythonCode: `def fib(n):                      # tree recursive: TWO recursive calls per invocation (for n > 1)
    if n <= 1:
        return n
    return fib(n - 1) + fib(n - 2)

def fib_memo(n, cache=None):     # same structure, but cached — no repeated work
    if cache is None:
        cache = {}
    if n <= 1:
        return n
    if n in cache:
        return cache[n]
    cache[n] = fib_memo(n - 1, cache) + fib_memo(n - 2, cache)
    return cache[n]`,
    executionTrace: `fib(4) branches into fib(3) and fib(2); fib(3) branches into fib(2) and fib(1); and so on.
fib(2) is independently recomputed from scratch in two different branches — this duplicated work is why
naive fib is exponential, while fib_memo computes each distinct n only once.`,
    commonMistakes: [
      "Writing naive tree-recursive Fibonacci (or similar) for even moderately large n and being surprised how slow it is, without realizing the same subproblems are recomputed exponentially many times.",
      "Assuming all tree-recursive functions are inherently slow — the branching factor and whether subproblems overlap both matter; non-overlapping tree recursion (e.g. simple binary tree traversal) is not inefficient the same way.",
      "Confusing 'two recursive calls' with 'twice the work' rather than understanding the branching compounds multiplicatively with depth.",
    ],
    practiceExercises: [
      {
        prompt: "Write a tree-recursive function count_subsets(n) that returns the number of subsets of a set of n elements, without using any formula (just recursion: each element is either in or out of a subset).",
        solutionHint: "Base case: count_subsets(0) = 1 (the empty subset). Recursive case: 2 * count_subsets(n - 1), reflecting 'in' and 'out' choices for one element.",
      },
    ],
  },
  {
    order: 14,
    slug: "fibonacci-recursive",
    title: "Fibonacci (Recursive)",
    summary: "The Fibonacci sequence, where each number is the sum of the two preceding ones, is a classic example of tree recursion.",
    content: `The Fibonacci sequence is defined as: fib(0) = 0, fib(1) = 1, and fib(n) = fib(n-1) + fib(n-2) for n > 1. This
definition translates almost directly into a recursive function, which is part of why it's such a common teaching
example — but the direct translation is also a cautionary tale about efficiency, since the naive version is
tree-recursive with exponential time complexity (see the "Tree Recursion" and "Time Complexity" modules).

The Fibonacci sequence begins: 0, 1, 1, 2, 3, 5, 8, 13, 21, 34, ... — each term after the first two is the sum of
the previous two. Note the two base cases (fib(0) and fib(1)) are both needed; without fib(1) = 1 as a base case,
the recursion would never bottom out correctly for odd-indexed terms.

Because naive recursive Fibonacci recomputes the same subproblems repeatedly, it's the standard motivating example
for memoization and dynamic programming: caching each fib(k) the first time it's computed turns an exponential
algorithm into a linear one, while keeping the same basic recursive structure.`,
    pythonCode: `def fib(n):
    if n <= 1:
        return n
    return fib(n - 1) + fib(n - 2)

[fib(i) for i in range(10)]
# [0, 1, 1, 2, 3, 5, 8, 13, 21, 34]`,
    executionTrace: `fib(5) = fib(4) + fib(3)
       = (fib(3) + fib(2)) + (fib(2) + fib(1))
       = ((fib(2)+fib(1)) + (fib(1)+fib(0))) + ((fib(1)+fib(0)) + 1)
       = ... eventually reduces, with fib(2) computed twice and fib(1)/fib(0) several times, to 5.`,
    commonMistakes: [
      "Forgetting the fib(1) = 1 base case and using only fib(0) = 0, which produces wrong results for n >= 2.",
      "Calling naive recursive fib(n) for n much above ~30 and being surprised it takes an extremely long time, without understanding the exponential blow-up from repeated subproblems.",
      "Off-by-one confusion about whether the sequence is 0-indexed starting at fib(0)=0 or 1-indexed starting at fib(1)=1 — different textbooks vary, so the indexing convention must be stated explicitly.",
    ],
    practiceExercises: [
      {
        prompt: "Using the fib_memo function from the 'Tree Recursion' module, explain in your own words why it avoids the exponential blow-up of naive fib.",
        solutionHint: "Each distinct value of n is computed at most once and then stored in the cache; any later call with the same n returns the cached value instead of recomputing the whole subtree.",
      },
    ],
  },
  {
    order: 15,
    slug: "factorial-recursive",
    title: "Factorial (Recursive)",
    summary: "The factorial of n, written n!, is the product of all positive integers up to n, and is defined recursively as n * (n-1)!.",
    content: `The factorial of a non-negative integer n, written n!, is the product 1 x 2 x 3 x ... x n, with the special case
0! = 1 by definition. This has a very natural recursive definition: n! = n x (n-1)!, with the base case 0! = 1 —
exactly the structure used as the running example throughout the "Base Cases" and "Recursive Cases" modules.

Factorial is linear recursion (see that module): each call makes exactly one further recursive call, so the number
of calls and the stack depth both grow directly proportional to n. It's also a good function to practice tracing
by hand, since each step is simple arithmetic, which lets you focus purely on understanding the call-stack
mechanics (see "Call Stack" and "Stack Frames") without getting lost in complicated logic.

Python integers have arbitrary precision, so factorial(100) computes the exact (very large) integer correctly
without overflow — but very large n will still eventually exceed the recursion limit and raise a RecursionError
before any arithmetic overflow would ever be a concern.`,
    pythonCode: `def factorial(n):
    if n < 0:
        raise ValueError("factorial is undefined for negative numbers")
    if n == 0:
        return 1
    return n * factorial(n - 1)

factorial(5)  # 120`,
    executionTrace: `factorial(4)
  -> 4 * factorial(3)
       -> 3 * factorial(2)
            -> 2 * factorial(1)
                 -> 1 * factorial(0)
                      -> 1                (base case)
                 -> 1 * 1 = 1
            -> 2 * 1 = 2
       -> 3 * 2 = 6
  -> 4 * 6 = 24`,
    commonMistakes: [
      "Using n == 1 as the base case instead of n == 0, which still works for positive n but means factorial(0) never terminates correctly (it would recurse into negative n).",
      "Not validating negative input, so factorial(-1) recurses forever, decrementing n without ever reaching 0.",
      "Writing `return factorial(n - 1)` without the `n *`, producing a function that always returns 1 (or 0) regardless of input.",
    ],
    practiceExercises: [
      {
        prompt: "Modify factorial to also return the total number of multiplications performed, as a second value, alongside the factorial itself.",
        solutionHint: "Have the recursive call return a (value, count) tuple; combine as (n * value, count + 1) in the recursive case, and (1, 0) in the base case.",
      },
    ],
  },
  {
    order: 16,
    slug: "binary-search-recursive",
    title: "Binary Search Using Recursion",
    summary: "Binary search finds a target value in a sorted list by repeatedly halving the search range, which maps naturally onto recursion.",
    content: `Binary search finds whether (and where) a target value appears in a **sorted** list by checking the middle
element and discarding half of the remaining range based on that comparison: if the target is smaller than the
middle element, it can only be in the left half; if larger, only in the right half; if equal, it's been found.
Repeating this on the remaining half — itself a smaller version of the same search problem — is exactly what makes
this a natural fit for recursion.

Binary search is linear recursion (one recursive call per invocation), but unlike factorial or sum_to, the input
size doesn't shrink by a fixed amount each call — it roughly **halves** each time. This is what gives binary
search its O(log n) time complexity (see the "Time Complexity" module): the number of times you can halve n before
reaching a single element is proportional to log2(n), not to n itself.

The base cases are: the range is empty (target not found), or the middle element equals the target (found). The
recursive case always narrows the range — correctness depends on the list actually being sorted beforehand;
binary search on an unsorted list gives meaningless results without raising any error.`,
    pythonCode: `def binary_search(nums, target, low=0, high=None):
    if high is None:
        high = len(nums) - 1
    if low > high:                 # base case: range is empty, not found
        return -1
    mid = (low + high) // 2
    if nums[mid] == target:        # base case: found
        return mid
    elif nums[mid] < target:
        return binary_search(nums, target, mid + 1, high)   # search right half
    else:
        return binary_search(nums, target, low, mid - 1)    # search left half`,
    executionTrace: `binary_search([1,3,5,7,9,11,13], 11)
  low=0 high=6 mid=3 nums[3]=7, 7 < 11 -> search right half
  low=4 high=6 mid=5 nums[5]=11, found! -> returns 5`,
    commonMistakes: [
      "Calling binary search on a list that isn't actually sorted — the algorithm will run without error but can return wrong results or miss the target.",
      "Off-by-one errors in updating low/high (e.g. using mid instead of mid + 1 / mid - 1), which can cause infinite recursion or skip the target.",
      "Forgetting the low > high base case, so a target that isn't present causes recursion past the end of a valid range.",
    ],
    practiceExercises: [
      {
        prompt: "Trace binary_search([2,4,6,8,10], 3) by hand and explain why it correctly returns -1.",
        solutionHint: "mid=6 first (index 2), 6 > 3 so search left half [2,4]; mid=4, 4 > 3 so search left half [2]; mid=2, 2 < 3 so search right half, which is now empty (low > high) -> -1.",
      },
    ],
  },
  {
    order: 17,
    slug: "tower-of-hanoi",
    title: "Tower of Hanoi",
    summary: "The Tower of Hanoi puzzle moves a stack of disks between pegs under size rules, and has an elegant recursive solution.",
    content: `The Tower of Hanoi is a puzzle with three pegs and a stack of differently-sized disks on one peg, largest on the
bottom. The goal is to move the entire stack to another peg, moving one disk at a time, and never placing a larger
disk on top of a smaller one. It's a classic example of a problem that looks hard to plan all at once, but has a
remarkably clean recursive solution once you stop trying to plan every individual move directly.

The recursive insight: to move n disks from a source peg to a target peg (using a third, auxiliary peg), first
move the top n-1 disks from source to auxiliary (a smaller version of the same problem), then move the single
largest remaining disk from source directly to target, then move those n-1 disks from auxiliary to target (another
smaller version of the same problem). The base case is moving 0 disks, which requires doing nothing.

Solving Tower of Hanoi for n disks requires exactly 2^n - 1 moves — this exponential move count (not to be
confused with the algorithm's time complexity in terms of recursive calls, which is also exponential, see "Time
Complexity") is why the puzzle becomes dramatically harder as disks are added: 10 disks need 1023 moves, 20 disks
need over a million.`,
    pythonCode: `def hanoi(n, source, target, auxiliary):
    if n == 0:
        return
    hanoi(n - 1, source, auxiliary, target)   # move n-1 disks out of the way
    print(f"Move disk {n} from {source} to {target}")
    hanoi(n - 1, auxiliary, target, source)   # move those n-1 disks onto the target

hanoi(3, "A", "C", "B")`,
    executionTrace: `hanoi(3, A, C, B) prints, in order:
Move disk 1 from A to C
Move disk 2 from A to B
Move disk 1 from C to B
Move disk 3 from A to C
Move disk 1 from B to A
Move disk 2 from B to C
Move disk 1 from A to C
Total: 2^3 - 1 = 7 moves.`,
    commonMistakes: [
      "Trying to plan out every individual disk move by hand/ahead of time instead of trusting the recursive decomposition (move n-1 out of the way, move the biggest disk, move n-1 back).",
      "Mixing up which peg is the 'auxiliary' in the two recursive calls — the auxiliary and target pegs swap roles between the first and second recursive call.",
      "Assuming the number of moves grows linearly with the number of disks, rather than exponentially (2^n - 1).",
    ],
    practiceExercises: [
      {
        prompt: "Without running the code, compute how many total 'Move disk' lines hanoi(4, 'A', 'C', 'B') will print.",
        solutionHint: "2^4 - 1 = 15 moves.",
      },
    ],
  },
  {
    order: 18,
    slug: "recursion-vs-iteration",
    title: "Recursion vs Iteration",
    summary: "Recursion and iteration (loops) are two different ways to express repeated computation; anything written one way can be rewritten the other way.",
    content: `Recursion and iteration (loops) are both ways of expressing "do this repeatedly, with the situation changing each
time" — they are not fundamentally different capabilities. In fact, any recursive function can be rewritten as an
equivalent loop (often by managing an explicit stack data structure yourself to replace what the call stack was
doing automatically), and many loops can be rewritten recursively.

Each has tradeoffs. Iterative solutions typically use a fixed, small amount of memory (just the loop variables),
while recursive solutions use stack space proportional to recursion depth (see "Call Stack") — which is why very
deep recursion can hit Python's recursion limit where an equivalent loop would not. On the other hand, recursive
solutions are often dramatically clearer for naturally self-similar problems (tree traversal, divide-and-conquer
algorithms like binary search or merge sort), where the iterative version requires manually managing a stack or
queue that the recursive version gets "for free" from the call stack.

A practical rule of thumb: prefer iteration when a simple loop expresses the logic clearly and recursion depth
could be large; prefer recursion when the problem is naturally defined in terms of smaller versions of itself and
the depth is bounded and reasonable.`,
    pythonCode: `# Recursive version
def factorial_recursive(n):
    if n == 0:
        return 1
    return n * factorial_recursive(n - 1)

# Iterative version — same result, constant stack usage
def factorial_iterative(n):
    result = 1
    for i in range(1, n + 1):
        result *= i
    return result

factorial_recursive(5) == factorial_iterative(5)  # True`,
    executionTrace: null,
    commonMistakes: [
      "Believing recursion is always slower or always faster than iteration — it depends on the specific algorithm and language implementation, not a blanket rule.",
      "Assuming every recursive algorithm must stay recursive, when an iterative version with an explicit stack can usually achieve the same result with more predictable memory use.",
      "Thinking recursion and iteration solve different classes of problems, rather than being two implementation strategies for the same underlying repeated computation.",
    ],
    practiceExercises: [
      {
        prompt: "Rewrite the countdown function from the 'Introduction to Recursion' module as an iterative while-loop.",
        solutionHint: "while n >= 0: print(n); n -= 1 — the same printed sequence, with no recursive calls or extra stack frames.",
      },
    ],
  },
  {
    order: 19,
    slug: "time-complexity-recursive",
    title: "Time Complexity of Recursive Algorithms",
    summary: "The time complexity of a recursive algorithm is typically found by counting how many total calls are made and how much work each call does.",
    content: `The time complexity of a recursive function is usually found by setting up a **recurrence relation** — an
equation describing the running time T(n) in terms of the running time of its recursive call(s) on smaller
inputs — and then solving or reasoning about that relation.

Linear recursive functions like factorial(n) make one call per level, with O(1) work per call (ignoring the
recursive call itself), giving T(n) = T(n-1) + O(1), which works out to O(n) overall — the same as an equivalent
loop.

Tree recursive functions can be far more expensive. Naive Fibonacci's recurrence is T(n) = T(n-1) + T(n-2) + O(1):
because the tree branches and the same subproblems get recomputed repeatedly (see "Recursion Tree"), this works
out to roughly O(2^n) — exponential time — even though the Fibonacci sequence itself only has n distinct values.
Memoizing it (computing each distinct subproblem once) brings this down to O(n).

Binary search's recurrence, T(n) = T(n/2) + O(1) — the input **halves** each call rather than shrinking by a fixed
amount — works out to O(log n), which is why binary search is so much faster than a linear scan on large inputs.`,
    pythonCode: `# Linear recursion: T(n) = T(n-1) + O(1)  =>  O(n)
def factorial(n):
    if n == 0: return 1
    return n * factorial(n - 1)

# Tree recursion with overlapping subproblems: T(n) = T(n-1) + T(n-2) + O(1)  =>  O(2^n)
def fib(n):
    if n <= 1: return n
    return fib(n - 1) + fib(n - 2)

# Halving recursion: T(n) = T(n/2) + O(1)  =>  O(log n)
def binary_search(nums, target, low=0, high=None):
    ...  # see the 'Binary Search Using Recursion' module`,
    executionTrace: null,
    commonMistakes: [
      "Assuming all recursive functions are automatically O(n) just because they 'look similar' to factorial, without checking how many recursive calls each invocation makes.",
      "Forgetting to account for work done at each call beyond the recursive call itself (e.g. a recursive call that also loops through a list does more than O(1) work per call).",
      "Confusing the number of distinct subproblems (n for Fibonacci) with the number of calls actually made (exponential for naive Fibonacci, due to repeated recomputation).",
    ],
    practiceExercises: [
      {
        prompt: "Write the recurrence relation for the Tower of Hanoi function (see that module) and state its time complexity in Big-O terms.",
        solutionHint: "T(n) = 2*T(n-1) + O(1), which solves to O(2^n) — matching the 2^n - 1 total moves the puzzle requires.",
      },
    ],
  },
  {
    order: 20,
    slug: "space-complexity-recursive",
    title: "Space Complexity of Recursive Algorithms",
    summary: "The space complexity of a recursive algorithm accounts for the memory used by the call stack, which depends on the maximum recursion depth.",
    content: `Space complexity measures how much memory an algorithm uses as a function of input size. For recursive
algorithms, a major (often dominant) contributor is the **call stack**: every active call holds a stack frame in
memory (see "Call Stack" and "Stack Frames") until it returns, so the maximum memory used by the stack is
proportional to the **maximum recursion depth reached**, not the total number of calls made over the function's
whole execution.

This is an important distinction from time complexity. Naive recursive Fibonacci makes an exponential *number* of
total calls (O(2^n) time), but at any given moment, the stack only holds one path from the root call down to the
current leaf — so its maximum depth, and therefore its stack space, is only O(n), not exponential. Many calls
happen, but they don't all exist on the stack simultaneously; most have already returned and been popped before
their siblings are even called.

Linear recursion like factorial(n) has both O(n) time and O(n) space, since depth grows proportionally with n.
Binary search has O(log n) time and, because each recursive call only needs to remember a small constant amount of
extra information (low/high bounds) and its depth is also O(log n), O(log n) space as well — much better than a
linear recursive scan.`,
    pythonCode: `def factorial(n):             # O(n) time, O(n) space — stack depth grows linearly with n
    if n == 0: return 1
    return n * factorial(n - 1)

def fib(n):                   # O(2^n) time, but only O(n) space — stack depth never exceeds n
    if n <= 1: return n
    return fib(n - 1) + fib(n - 2)

def binary_search(nums, target, low=0, high=None):   # O(log n) time AND O(log n) space
    ...  # see the 'Binary Search Using Recursion' module`,
    executionTrace: `For fib(4), even though 9 total calls are made across the whole execution (count the nodes in the
recursion tree from the 'Recursion Tree' module), the stack never holds more than 4 frames at once — one for
each level from fib(4) down to a leaf — because calls on the left side of the tree fully return and get
popped before the calls on the right side are even made.`,
    commonMistakes: [
      "Assuming space complexity equals the total number of calls made (which tracks time complexity), rather than the maximum number of calls simultaneously on the stack (which tracks space complexity).",
      "Forgetting that each stack frame's own local data (not just the function call overhead) counts toward space complexity — a recursive call that also builds a large local list adds more than constant space per frame.",
      "Assuming all tree-recursive functions must have exponential space complexity just because they have exponential time complexity — depth, not call count, determines stack space.",
    ],
    practiceExercises: [
      {
        prompt: "Explain why naive recursive fib(30) takes noticeably long to run (its time complexity) but does not come close to causing a RecursionError (its space complexity).",
        solutionHint: "Time is driven by the total number of calls (~2^30, enormous), but stack space is driven only by maximum depth (~30, tiny) since most branches finish and pop before siblings are explored.",
      },
    ],
  },
];
