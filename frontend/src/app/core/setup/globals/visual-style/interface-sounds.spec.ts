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

import { vi } from 'vitest';
import { playSound } from './interface-sounds';

describe('playSound', () => {
  const start = vi.fn();

  class FakeAudioContext {
    state = 'running';
    currentTime = 0;
    destination = {};

    createOscillator() {
      const frequency = { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() };
      return { frequency, connect: <T>(node:T) => node, start, stop: vi.fn() };
    }

    createGain() {
      const gain = { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() };
      return { gain, connect: <T>(node:T) => node };
    }
  }

  beforeEach(() => {
    start.mockClear();
    vi.stubGlobal('AudioContext', FakeAudioContext);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete document.body.dataset.visualStyle;
    delete document.body.dataset.interfaceSounds;
  });

  it.each(['jelly', 'garden', 'aquarium'])('plays the %s instrument when enabled', (style) => {
    document.body.dataset.visualStyle = style;
    document.body.dataset.interfaceSounds = 'true';
    playSound('navigate');

    expect(start).toHaveBeenCalled();
  });

  it('stays silent when sounds are disabled', () => {
    document.body.dataset.visualStyle = 'jelly';
    document.body.dataset.interfaceSounds = 'false';
    playSound('navigate');

    expect(start).not.toHaveBeenCalled();
  });

  it('stays silent with the default style', () => {
    document.body.dataset.interfaceSounds = 'true';
    playSound('navigate');

    expect(start).not.toHaveBeenCalled();
  });
});
