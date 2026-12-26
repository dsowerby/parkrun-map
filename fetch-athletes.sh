#!/bin/bash
SOURCE_DIR=$(dirname "$0")
cd "$SOURCE_DIR"
for ATHLETE in $(ls docs/athletes/*.json | xargs basename -s .json | sort -n); do
  pipenv run python "fetch-athlete.py" "$ATHLETE"
  sleep 5
done
