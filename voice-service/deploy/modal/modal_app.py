"""
Modal (only if you accept adding a card; set the workspace spend limit to $0 first so it hard-stops at the
free monthly credit). Same image, same /tts contract.

  modal secret create chitti-voice VOICE_API_TOKEN=<token>
  modal deploy voice-service/deploy/modal/modal_app.py
"""
import modal

image = modal.Image.from_registry('ghcr.io/dineshr0610/chitti-voice:latest').env({'TTS_THREADS': '2'})
app = modal.App('chitti-voice')


@app.function(image=image, secrets=[modal.Secret.from_name('chitti-voice')], cpu=1.0, memory=2048,
              max_containers=1, scaledown_window=120, timeout=60)
@modal.concurrent(max_inputs=16)
@modal.asgi_app()
def web():
    import sys
    sys.path.insert(0, '/app')
    import app as service
    return service.app
