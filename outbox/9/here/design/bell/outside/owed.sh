#!/bin/bash
cd "$(dirname "$0")"
mkdir -p try
S=("run.sh paint.py market" "run.sh paint.py cloth" "run.sh paint.py chain" "run.sh paint.py lights"
"run.sh land.py" "run.sh paint.py core" "run.sh paint.py deck" "run.sh paint.py rail" "run.sh paint.py bronze" "run.sh paint.py bell" "run.sh paint.py inner" "run.sh paint.py gilt beam argent" "run.sh paint.py frame"
"run.sh paint.py gold" "run.sh paint.py leaf" "run.sh paint.py petal-gold" "run.sh paint.py west" "run.sh tiles.py walk=outside-walk" "run.sh tiles.py wall-low=outside-wall-low" "run.sh tiles.py wall-high=outside-wall-high:2"
"run.sh web.py" "run.sh weights.py"
"run.sh glance.mjs near gate" "run.sh glance.mjs near porch" "run.sh glance.mjs room arrive"
"run.sh views.py -v" "run.sh floors.py" "run.sh openings.py" "judge.sh"
"run.sh proof.py room" "run.sh proof.py near" "run.sh proof.py far" "run.sh views.py --judge"
"run.sh glance.mjs near walk hood" "run.sh glance.mjs near stalls ware-bells" "run.sh glance.mjs near ware-wire ware-toys" "run.sh glance.mjs near span niche"
"run.sh glance.mjs near lip" "run.sh glance.mjs near dormer" "run.sh glance.mjs near under" "run.sh parts.py" "run.sh hang.py")
for ((i = ${1:-1}; i <= ${#S[@]}; i++)); do
  s=${S[i - 1]}
  echo "== $i of ${#S[@]}: $s" | tee -a try/owed.log
  bash free.sh || exit 76
  bash $s 2>&1 | tee -a try/owed.log
  c=${PIPESTATUS[0]}
  if [ $c != 0 ]; then echo "stopped at step $i with exit $c; go on with: bash owed.sh $i" | tee -a try/owed.log; exit $c; fi
done
echo "all steps done" | tee -a try/owed.log
