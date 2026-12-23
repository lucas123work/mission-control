"""The hub's own checks: numbers are never guessed, a backup is never cut short, and nothing personal goes to another AI."""
import io, json, pathlib, subprocess, sys, urllib.error

import pytest

sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))
import backup, council, pulse  # noqa: E402


def lines(path, docs):
    path.write_text('\n'.join(json.dumps({'id': k, 'data': v, 'version': 1}) for k, v in docs.items()))
    return str(path)


# ---- backup
def test_backup_has_every_row(tmp_path):
    a, b, out = lines(tmp_path / 'a', {'x': {'t': 'ü'}, 'y': {'t': 2}}), lines(tmp_path / 'b', {'main': {'v': 2}}), tmp_path / 'o.json'
    backup.main([str(out), f'tasks={a}', f'player/main={b}'])
    o = json.loads(out.read_text())
    assert o['app'] == 'hq-backup' and o['docs'] == {'tasks/x': {'t': 'ü'}, 'tasks/y': {'t': 2}, 'player/main': {'v': 2}}


def test_a_short_backup_never_replaces_a_good_one(tmp_path):
    a, out = lines(tmp_path / 'a', {'x': {}}), tmp_path / 'o.json'
    out.write_text('good')
    with pytest.raises(SystemExit):
        backup.main([str(out), f'tasks={a}', '--was', '100'])
    with pytest.raises(SystemExit):
        backup.main([str(out), 'tasks=/nowhere'])
    assert out.read_text() == 'good'


def test_a_half_written_row_stops_the_backup(tmp_path):
    (tmp_path / 'a').write_text('{"id":"x","data":{"t":')
    with pytest.raises(SystemExit):
        backup.main([str(tmp_path / 'o'), f'tasks={tmp_path / "a"}'])


# ---- second opinions
@pytest.mark.parametrize('text', ['write to sam@example.com', 'call 07700 900123', 'improve my CV', 'reply to this client'])
def test_personal_text_is_never_sent(tmp_path, monkeypatch, text):
    monkeypatch.setattr(council, 'call', lambda *a: pytest.fail('it was sent'))
    (tmp_path / 'p').write_text(text)
    with pytest.raises(SystemExit):
        council.main(['ask', str(tmp_path / 'p')])


def test_public_channel_text_is_allowed():
    assert council.personal('Rank these titles: AI Fought a War While We Slept. 986,000 views, 17 clips, 2027.') is None


def test_picks_the_newest_stable_flash():
    m = lambda n, g='generateContent': {'name': 'models/' + n, 'supportedGenerationMethods': [g]}
    assert council.pick([m('gemini-2.5-flash'), m('gemini-3.6-flash'), m('gemini-3.6-flash-lite'), m('gemini-9-flash-preview'), m('gemini-4-pro'), m('gemini-5-flash', 'embedContent')]) == 'models/gemini-3.6-flash'
    assert council.pick([]) is None


def test_no_key_is_reported_not_hidden(monkeypatch):
    def no(*a):
        raise urllib.error.HTTPError('u', 403, 'no', {}, io.BytesIO())
    monkeypatch.setattr(council, 'call', no)
    assert council.gemini() == {'on': False, 'note': 'no key saved yet'}


def test_an_answer_leaves_out_the_thinking(monkeypatch):
    def call(url, body=None):
        return {'candidates': [{'content': {'parts': [{'text': 'hmm', 'thought': True}, {'text': 'Title B'}]}}]} if body else {'models': [{'name': 'models/gemini-3-flash', 'supportedGenerationMethods': ['generateContent']}]}
    monkeypatch.setattr(council, 'call', call)
    assert council.gemini('x')['text'] == 'Title B'


# ---- numbers
def run_channel(monkeypatch, tmp_path, old, got):
    monkeypatch.setattr(pulse.time, 'sleep', lambda s: None)
    monkeypatch.setattr(pulse.subprocess, 'run', lambda *a, **k: subprocess.CompletedProcess(a, 0, stdout=json.dumps({'data': got}) if got else ''))
    pulse.channel(lines(tmp_path / 'old', {'channel': old}), tmp_path / 'out')
    return json.loads((tmp_path / 'out').read_text())


def test_a_number_that_could_not_be_read_keeps_its_last_value(monkeypatch, tmp_path):
    old = {'yt': {'subs': 26, 'views': 12}, 'tt': {'followers': 3}, 'h': [{'t': 1, 'ys': 26}], 'at': 1}
    out = run_channel(monkeypatch, tmp_path, old, None)
    assert out['yt'] == old['yt'] and out['h'] == old['h'] and 'at' not in out
    out = run_channel(monkeypatch, tmp_path, old, {'yt': {'subs': 27}})
    assert out['yt'] == {'subs': 27, 'views': 12} and out['tt'] == old['tt'] and len(out['h']) == 2 and 'tf' not in out['h'][-1]


def test_thin_keeps_both_ends():
    r = pulse.thin(list(range(1000)), 50)
    assert len(r) == 50 and r[0] == 0 and r[-1] == 999
