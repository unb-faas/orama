#!/bin/bash
ID=$1
USECASE=$2

if [ -n "${ID}" ] && [ -n "${USECASE}" ]; then
  rm -rf "/provisions/${ID}/${USECASE}"
  rm -rf "/logs/${ID}/${USECASE}"
fi
