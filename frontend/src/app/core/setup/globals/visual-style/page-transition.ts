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

type CustomVisualStyle = 'jelly'|'garden'|'aquarium';

interface Point { x:number, y:number }

interface Transition {
  cover:() => Promise<unknown>;
  reveal:() => Promise<unknown>;
}

const EASING = 'cubic-bezier(.6, 0, .3, 1)';
const DURATION = 280;
const RENDER_TIMEOUT = 2000;
const SECTION_LINKS = '#main-menu a, .op-app-header a';

const COLORS:Record<CustomVisualStyle, string[]> = {
  jelly: ['#ff5c93', '#38d6c4', '#2340e0'],
  garden: ['#ff8126', '#ffc531', '#ff8fae', '#7fd67a', '#0a5a47'],
  aquarium: ['#5df0c8', '#ff7b66'],
};

function addShape(overlay:HTMLElement, styles:Partial<CSSStyleDeclaration>):HTMLElement {
  const shape = document.createElement('div');
  Object.assign(shape.style, { position: 'absolute' }, styles);
  overlay.append(shape);
  return shape;
}

function play(element:Element, keyframes:Keyframe[], options:KeyframeAnimationOptions = {}):Promise<unknown> {
  return element
    .animate(keyframes, { duration: DURATION, easing: EASING, fill: 'both', ...options })
    .finished
    .catch(() => undefined);
}

function blob(overlay:HTMLElement, { x, y }:Point):Transition {
  const radius = Math.hypot(window.innerWidth, window.innerHeight);
  const circles = COLORS.jelly.map((backgroundColor) => addShape(overlay, {
    backgroundColor,
    left: `${x - radius}px`,
    top: `${y - radius}px`,
    width: `${radius * 2}px`,
    height: `${radius * 2}px`,
    borderRadius: '50%',
    transform: 'scale(0)',
  }));

  return {
    cover: () => Promise.all(circles.map((circle, index) => (
      play(circle, [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { delay: index * 60 })
    ))),
    reveal: () => play(overlay, [{ opacity: 1 }, { opacity: 0 }]),
  };
}

function petals(overlay:HTMLElement):Transition {
  const width = 100 / COLORS.garden.length;
  const columns = COLORS.garden.map((backgroundColor, index) => addShape(overlay, {
    backgroundColor,
    left: `${index * width - 1}%`,
    top: '0',
    width: `${width + 2}%`,
    height: '100%',
    transform: 'translateY(-105%)',
  }));
  const sweep = (from:Keyframe, to:Keyframe) => Promise.all(columns.map((column, index) => (
    play(column, [from, to], { delay: index * 30 })
  )));

  return {
    cover: () => sweep(
      { transform: 'translateY(-105%)', borderRadius: '0 0 120px 0' },
      { transform: 'none', borderRadius: '0' },
    ),
    reveal: () => sweep(
      { transform: 'none', borderRadius: '0' },
      { transform: 'translateY(105%)', borderRadius: '120px 0 0 0' },
    ),
  };
}

function wave(overlay:HTMLElement):Transition {
  const crest = 80;
  const water = addShape(overlay, {
    inset: `-${crest}px 0 0 0`,
    transform: 'translateY(100%)',
  });
  const paths = [
    'M0 24Q50 0 100 24T200 24T300 24T400 24V400H0z',
    'M0 34Q50 52 100 34T200 34T300 34T400 34V400H0z',
  ];
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 400 400');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('width', '100%');
  svg.setAttribute('height', '100%');
  paths.forEach((d, index) => {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', COLORS.aquarium[index]);
    svg.append(path);
  });
  water.append(svg);

  const bubbles = Array.from({ length: 12 }, (_, index) => {
    const size = `${14 + (index * 7) % 40}px`;
    return addShape(overlay, {
      left: `${(index * 37) % 100}%`,
      top: '100%',
      width: size,
      height: size,
      border: '4px solid #fff',
      borderRadius: '50%',
    });
  });

  return {
    cover: () => {
      bubbles.forEach((bubble, index) => {
        void play(
          bubble,
          [{ transform: 'none' }, { transform: `translateY(-${window.innerHeight + 100}px)` }],
          { duration: DURATION * 2 + index * 20, easing: 'ease-out' },
        );
      });
      return play(water, [{ transform: 'translateY(100%)' }, { transform: 'none' }]);
    },
    reveal: () => play(water, [{ transform: 'none' }, { transform: 'translateY(100%)' }]),
  };
}

const TRANSITIONS:Record<CustomVisualStyle, (overlay:HTMLElement, origin:Point) => Transition> = {
  jelly: blob,
  garden: petals,
  aquarium: wave,
};

function activeStyle():CustomVisualStyle|null {
  const { visualStyle, pageAnimations } = document.body.dataset;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (pageAnimations !== 'true' || reducedMotion || !visualStyle || !(visualStyle in TRANSITIONS)) {
    return null;
  }

  return visualStyle as CustomVisualStyle;
}

function createOverlay():HTMLElement {
  const overlay = document.createElement('div');
  overlay.className = 'visual-style-transition';
  overlay.setAttribute('aria-hidden', 'true');
  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    overflow: 'hidden',
    pointerEvents: 'none',
    zIndex: '100000',
  });
  // Turbo replaces the body while the overlay has to stay in place.
  document.documentElement.append(overlay);
  return overlay;
}

function nextRender(target:Document):Promise<void> {
  return new Promise((resolve) => {
    const timeout = window.setTimeout(resolve, RENDER_TIMEOUT);
    target.addEventListener('turbo:render', () => {
      window.clearTimeout(timeout);
      resolve();
    }, { once: true });
  });
}

export function addPageTransitions(target:Document = document, signal?:AbortSignal):void {
  let origin:Point|null = null;

  target.addEventListener('turbo:click', (event) => {
    const link = event.target as Element;
    const { clientX, clientY } = event.detail.originalEvent;
    origin = link.closest(SECTION_LINKS) ? { x: clientX, y: clientY } : null;
  }, { signal });

  target.addEventListener('turbo:load', () => { origin = null; }, { signal });

  target.addEventListener('turbo:before-render', (event) => {
    const style = activeStyle();
    if (!origin || !style || event.defaultPrevented) return;

    event.preventDefault();
    const overlay = createOverlay();
    const transition = TRANSITIONS[style](overlay, origin);
    origin = null;

    void transition.cover()
      .then(() => {
        const rendered = nextRender(target);
        event.detail.resume(undefined);
        return rendered;
      })
      .then(() => transition.reveal())
      .finally(() => overlay.remove());
  }, { signal });
}
