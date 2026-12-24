//-- copyright
// OpenProject is an open source project management software.
// Copyright (C) the OpenProject GmbH
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the GNU General Public License version 3.
//
// OpenProject is a fork of ChiliProject, which is a fork of Redmine. The copyright follows:
// Copyright (C) 2006-2013 Jean-Philippe Lang
// Copyright (C) 2010-2013 the ChiliProject Team
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the GNU General Public License
// as published by the Free Software Foundation; either version 2
// of the License, or (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with this program. If not, see <https://www.gnu.org/licenses/>.
//
// See COPYRIGHT and LICENSE files for more details.
//++

type SoundName = 'navigate'|'press'|'drop'|'success';

interface Instrument {
  scale:number[];
  strike:(play:PlayTone, frequency:number, at:number) => void;
}

type PlayTone = (type:OscillatorType, frequency:number, at:number, length:number, gain:number, glideTo?:number) => void;

const VOLUME = 0.12;

const INSTRUMENTS:Record<string, Instrument> = {
  jelly: {
    scale: [523, 587, 659, 784, 880, 1047],
    strike: (play, frequency, at) => {
      play('sine', frequency, at, 0.25, 1);
      play('sine', frequency * 4, at, 0.08, 0.25);
    },
  },
  garden: {
    scale: [392, 494, 587, 740, 880, 988],
    strike: (play, frequency, at) => {
      play('triangle', frequency, at, 0.6, 0.9);
      play('sine', frequency * 2, at, 0.4, 0.3);
    },
  },
  aquarium: {
    scale: [330, 392, 494, 587, 659, 784],
    strike: (play, frequency, at) => play('sine', frequency * 0.7, at, 0.22, 1.1, frequency * 1.5),
  },
};

const MELODIES:Record<SoundName, { note:number, at:number }[]> = {
  navigate: [{ note: 0, at: 0 }, { note: 1, at: 0.07 }, { note: 2, at: 0.14 }],
  press: [{ note: 2, at: 0 }],
  drop: [{ note: 0, at: 0 }, { note: 3, at: 0.08 }],
  success: [{ note: 0, at: 0 }, { note: 2, at: 0.09 }, { note: 3, at: 0.18 }, { note: 5, at: 0.27 }],
};

let context:AudioContext|undefined;

function playTone(audio:AudioContext):PlayTone {
  return (type, frequency, at, length, gain, glideTo) => {
    const start = audio.currentTime + at;
    const oscillator = audio.createOscillator();
    const envelope = audio.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (glideTo) oscillator.frequency.exponentialRampToValueAtTime(glideTo, start + length * 0.6);

    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(gain * VOLUME, start + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + length);

    oscillator.connect(envelope).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + length);
  };
}

export function playSound(name:SoundName):void {
  const { visualStyle, interfaceSounds } = document.body.dataset;
  const instrument = visualStyle ? INSTRUMENTS[visualStyle] : undefined;
  if (interfaceSounds !== 'true' || !instrument) return;

  context ??= new AudioContext();
  if (context.state === 'suspended') void context.resume();

  const play = playTone(context);
  MELODIES[name].forEach(({ note, at }) => instrument.strike(play, instrument.scale[note], at));
}

export function addInterfaceSounds(target:Document = document, signal?:AbortSignal):void {
  target.addEventListener('click', (event) => {
    if (!event.isTrusted || !(event.target instanceof Element)) return;

    if (event.target.closest('a[href]')) {
      playSound('navigate');
    } else if (event.target.closest('button, .button, [role="button"], input[type="checkbox"], input[type="radio"]')) {
      playSound('press');
    }
  }, { capture: true, signal });

  target.addEventListener('drop', () => playSound('drop'), { capture: true, signal });

  target.addEventListener('turbo:submit-end', (event) => {
    if (event.detail.success) playSound('success');
  }, { signal });
}
