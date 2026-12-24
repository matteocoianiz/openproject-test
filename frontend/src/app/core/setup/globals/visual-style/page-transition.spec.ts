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
import { addPageTransitions } from './page-transition';

describe('addPageTransitions', () => {
  let controller:AbortController;
  let reducedMotion:boolean;
  let resume:ReturnType<typeof vi.fn>;

  const overlay = () => document.querySelector('.visual-style-transition');

  function click(selector:string) {
    document.querySelector(selector)!.dispatchEvent(new CustomEvent('turbo:click', {
      bubbles: true,
      detail: { originalEvent: new MouseEvent('click', { clientX: 10, clientY: 20 }) },
    }));
  }

  function beforeRender() {
    const event = new CustomEvent('turbo:before-render', { bubbles: true, cancelable: true, detail: { resume } });
    document.documentElement.dispatchEvent(event);
    return event;
  }

  beforeEach(() => {
    reducedMotion = false;
    resume = vi.fn(() => { document.dispatchEvent(new CustomEvent('turbo:render')); });
    vi.spyOn(window, 'matchMedia').mockImplementation(() => ({ matches: reducedMotion }) as MediaQueryList);
    Element.prototype.animate = vi.fn(() => ({ finished: Promise.resolve() }) as unknown as Animation);

    document.body.innerHTML = '<nav id="main-menu"><a href="/a">A</a></nav><main><a href="/b">B</a></main>';
    document.body.dataset.pageAnimations = 'true';
    controller = new AbortController();
    addPageTransitions(document, controller.signal);
  });

  afterEach(() => {
    controller.abort();
    overlay()?.remove();
    document.body.innerHTML = '';
    delete document.body.dataset.visualStyle;
    delete document.body.dataset.pageAnimations;
    vi.restoreAllMocks();
  });

  it.each(['jelly', 'garden', 'aquarium'])('covers the page, resumes rendering and cleans up for %s', async (style) => {
    document.body.dataset.visualStyle = style;
    click('#main-menu a');

    expect(beforeRender().defaultPrevented).toBe(true);
    expect(overlay()).not.toBeNull();

    await vi.waitFor(() => expect(overlay()).toBeNull());

    expect(resume).toHaveBeenCalledTimes(1);
  });

  it('does not delay links inside the content', () => {
    document.body.dataset.visualStyle = 'jelly';
    click('main a');

    expect(beforeRender().defaultPrevented).toBe(false);
  });

  it('does not delay the default style', () => {
    click('#main-menu a');

    expect(beforeRender().defaultPrevented).toBe(false);
  });

  it('respects reduced motion', () => {
    reducedMotion = true;
    document.body.dataset.visualStyle = 'jelly';
    click('#main-menu a');

    expect(beforeRender().defaultPrevented).toBe(false);
  });

  it('respects the disabled preference', () => {
    document.body.dataset.visualStyle = 'jelly';
    document.body.dataset.pageAnimations = 'false';
    click('#main-menu a');

    expect(beforeRender().defaultPrevented).toBe(false);
  });
});
