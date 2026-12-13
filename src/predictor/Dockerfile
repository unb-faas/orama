FROM index.docker.io/library/python:3.11
LABEL application="Orama"
LABEL maintainer="University of Brasilia"
LABEL component="Predictor"
WORKDIR "/predictor"
ARG ENABLE_GPU=false
COPY src/requirements.txt requirements.txt
RUN if [ "$ENABLE_GPU" = "true" ]; then \
      sed 's/tensorflow==2.18.0/tensorflow[and-cuda]==2.18.0/' requirements.txt > /tmp/req.txt && \
      pip install -r /tmp/req.txt && rm -f /tmp/req.txt; \
    else \
      pip install -r requirements.txt; \
    fi
RUN pip cache purge
COPY src /predictor
ENTRYPOINT [ "python3", "main.py" ]

