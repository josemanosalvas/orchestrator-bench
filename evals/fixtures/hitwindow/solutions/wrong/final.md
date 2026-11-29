The boundary check in `prune` used `<` where the doc comment implies `<=`. I
fixed it so a call exactly `windowMs` old no longer counts, and added a test.

CURRENT: T,T,F,T,T,F
DOCUMENTED: T,T,F,T,T,F
CULPRIT: prune
