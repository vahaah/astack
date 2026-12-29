---- MODULE SessionRepo ----
VARIABLES repo, record, window
vars == <<repo, record, window>>
Ids == {"made", "other"}
Records == {"none", "pending", "made", "other"}
Settle(r, at) == IF r = "pending" THEN at ELSE r
Init == repo = "none" /\ record = "none" /\ window = FALSE
MakeRepo == /\ repo = "none"
            /\ repo' \in {"none", "made"}
            /\ record' = "pending"
            /\ window' = TRUE
Shell == /\ record' = Settle(record, repo)
         /\ window' = FALSE
         /\ UNCHANGED repo
Appear == /\ ~window
          /\ repo # "other"
          /\ repo' = "other"
          /\ UNCHANGED <<record, window>>
Next == MakeRepo \/ Shell \/ Appear
Spec == Init /\ [][Next]_vars
TypeOK == repo \in {"none"} \cup Ids /\ record \in Records /\ window \in BOOLEAN
NeverBoundToOther == record # "other"
====
