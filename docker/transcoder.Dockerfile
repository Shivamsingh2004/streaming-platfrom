FROM jrottenberg/ffmpeg:6.0-alpine

RUN apk add --no-cache bash

WORKDIR /app
COPY transcoder/transcode.sh .
RUN chmod +x transcode.sh

# The container idles by default; invoke transcode.sh per stream key via:
# docker-compose exec transcoder ./transcode.sh <stream_key>
CMD ["bash", "-c", "while true; do echo 'Transcoder ready - waiting for streams'; sleep 30; done"]
