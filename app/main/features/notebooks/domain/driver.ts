// The program that stands between Queue-tea and Jupyter's kernel. It is given
// to Python on its command line, so there is no file to ship or to find. One
// JSON object a line each way: runs and interrupts in, what the cells print out.
// The kernel's own output goes nowhere, or it would mix with those lines.
export const DRIVER = `
import json, queue, sys, threading
from ipykernel.kernelspec import get_kernel_dict
from jupyter_client import KernelManager
from jupyter_client.kernelspec import KernelSpec
from subprocess import DEVNULL

out = sys.stdout
def say(**what):
    out.write(json.dumps(what, default=str) + '\\n')
    out.flush()

# This Python's own kernel, whatever else is installed under the same name.
manager = KernelManager()
manager._kernel_spec = KernelSpec(**get_kernel_dict())
manager.start_kernel(cwd=sys.argv[1], stdout=DEVNULL, stderr=DEVNULL)
client = manager.client()
client.start_channels()
client.wait_for_ready(timeout=60)
say(ready='.'.join(str(n) for n in sys.version_info[:3]))

asks = queue.Queue()
def listen():
    for line in sys.stdin:
        asks.put(json.loads(line))
    asks.put({'op': 'stop'})
threading.Thread(target=listen, daemon=True).start()

runs = {}
def piece(kind, content):
    if kind == 'stream':
        return {'kind': 'stream', 'name': content['name'], 'text': content['text']}
    if kind in ('display_data', 'update_display_data'):
        id = content.get('transient', {}).get('display_id')
        return {'kind': 'display' if kind == 'display_data' else 'update', 'data': content['data'], 'metadata': content['metadata'], 'id': id}
    if kind == 'execute_result':
        return {'kind': 'result', 'data': content['data'], 'metadata': content['metadata'], 'count': content['execution_count']}
    if kind == 'error':
        return {'kind': 'error', 'name': content['ename'], 'value': content['evalue'], 'traceback': content['traceback']}
    if kind == 'clear_output':
        return {'kind': 'clear', 'wait': bool(content.get('wait'))}

def settle(run):
    if run['idle'] and run['reply'] and not run['told']:
        run['told'] = True
        say(run=run['name'], end=run['reply'])

def hear():
    try:
        message = client.get_iopub_msg(timeout=0.05)
    except queue.Empty:
        return
    run = runs.get(message['parent_header'].get('msg_id'))
    if run is None:
        return
    if message['msg_type'] == 'status':
        if message['content']['execution_state'] == 'idle':
            run['idle'] = True
            settle(run)
        return
    said = piece(message['msg_type'], message['content'])
    if said is not None:
        say(run=run['name'], piece=said)

def answer():
    try:
        message = client.get_shell_msg(timeout=0)
    except queue.Empty:
        return
    run = runs.get(message['parent_header'].get('msg_id'))
    if run is None or message['msg_type'] != 'execute_reply':
        return
    content = message['content']
    how = {'ok': 'ok', 'error': 'error'}.get(content['status'], 'skipped')
    run['reply'] = {'how': how, 'count': content.get('execution_count') if how != 'skipped' else None}
    settle(run)

going = True
while going:
    while not asks.empty():
        ask = asks.get()
        if ask['op'] == 'run':
            runs[client.execute(ask['code'], allow_stdin=False)] = {'name': ask['run'], 'idle': False, 'reply': None, 'told': False}
        elif ask['op'] == 'interrupt':
            manager.interrupt_kernel()
        else:
            going = False
    hear()
    answer()
    if going and not manager.is_alive():
        say(died=True)
        break
client.stop_channels()
manager.shutdown_kernel(now=True)
`

// Whether a Python can do this at all. Run apart, so the reason is plain.
export const PROBE = 'import ipykernel, jupyter_client'

export type DriverLine = { ready: string } | { run: string; piece: unknown } | { run: string; end: unknown } | { died: true }

// One line of the program's, or null for anything it doesn't say.
export const driverLine = (line: string): DriverLine | null => {
  try {
    const said = JSON.parse(line) as Record<string, unknown> | null
    if (typeof said !== 'object' || said === null) return null
    if (typeof said.ready === 'string') return { ready: said.ready }
    if (said.died === true) return { died: true }
    if (typeof said.run !== 'string') return null
    if (typeof said.piece === 'object' && said.piece !== null) return { run: said.run, piece: said.piece }

    return typeof said.end === 'object' && said.end !== null ? { run: said.run, end: said.end } : null
  } catch {
    return null
  }
}
