/-- The later of two times, or the one that exists. A merge of two replicas. -/
def join (a b : Option Nat) : Option Nat :=
  match a, b with
  | none, y => y
  | x, none => x
  | some x, some y => some (max x y)

theorem join_assoc (a b c : Option Nat) : join (join a b) c = join a (join b c) := by
  cases a <;> cases b <;> cases c <;> simp [join, Nat.max_assoc]

theorem join_comm (a b : Option Nat) : join a b = join b a := by
  cases a <;> cases b <;> simp [join, Nat.max_comm]

theorem join_idem (a : Option Nat) : join a a = a := by
  cases a <;> simp [join]
