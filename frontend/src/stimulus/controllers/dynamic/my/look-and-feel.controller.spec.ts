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

import { userEvent } from 'vitest/browser';
import { setupStimulusTest, type StimulusTestContext } from 'core-stimulus/test-helpers';
import LookAndFeelController from './look-and-feel.controller';

describe('LookAndFeelController', () => {
  let ctx:StimulusTestContext;

  async function mount(selectedStyle:string, selectedMode = 'light') {
    ctx = await setupStimulusTest({ controllers: { 'my--look-and-feel': LookAndFeelController } });
    await ctx.mount(`
      <form data-controller="my--look-and-feel"
            data-my--look-and-feel-style-color-modes-value='{"garden":"light","aquarium":"dark"}'>
        <label>Visual style
          <select data-my--look-and-feel-target="visualStyleSelect"
                  data-action="my--look-and-feel#updateVisualStyleOptions">
            <option value="default" ${selectedStyle === 'default' ? 'selected' : ''}>OpenProject default</option>
            <option value="garden" ${selectedStyle === 'garden' ? 'selected' : ''}>Garden party</option>
            <option value="aquarium">Aquarium</option>
          </select>
        </label>
        <div class="FormControl-check-group-wrap">
          <fieldset data-my--look-and-feel-target="visualStyleOptions">
            <label><input type="checkbox"> Play sounds</label>
          </fieldset>
        </div>
        <div class="FormControl">
          <label>Color mode
            <select data-my--look-and-feel-target="themeSelect">
              <option value="light">Light</option>
              <option value="sync_with_os" ${selectedMode === 'sync_with_os' ? 'selected' : ''}>Automatic</option>
            </select>
          </label>
        </div>
        <div data-view-component="true">
          <fieldset data-my--look-and-feel-target="autoThemeContrast">
            <label><input type="checkbox" data-my--look-and-feel-target="forceLightContrast"
                          data-action="my--look-and-feel#updateContrastWarning"> Force light contrast</label>
            <label><input type="checkbox" data-my--look-and-feel-target="forceDarkContrast"
                          data-action="my--look-and-feel#updateContrastWarning"> Force dark contrast</label>
          </fieldset>
        </div>
        <div data-view-component="true">
          <fieldset data-my--look-and-feel-target="singleThemeContrast">
            <label><input type="checkbox" data-my--look-and-feel-target="increaseContrast"
                          data-action="my--look-and-feel#updateContrastWarning"> Increase contrast</label>
          </fieldset>
        </div>
        <p data-my--look-and-feel-target="contrastWarning" hidden>Contrast warning</p>
      </form>
    `);
  }

  const styleSelect = () => ctx.screen.getByLabelText('Visual style');
  const colorMode = () => ctx.screen.getByLabelText('Color mode');
  const warning = () => ctx.screen.getByText('Contrast warning');
  const sounds = () => ctx.screen.getByLabelText('Play sounds');

  afterEach(() => ctx?.dispose());

  it('offers the color mode only for the original design', async () => {
    await mount('default');

    expect(colorMode()).toBeEnabled();
    expect(sounds()).not.toBeVisible();
  });

  it('offers the style options once Garden party is selected', async () => {
    await mount('default');
    await userEvent.selectOptions(styleSelect(), 'garden');

    expect(colorMode()).toBeDisabled();
    expect(colorMode()).not.toBeVisible();
    expect(sounds()).toBeVisible();
  });

  it('restores the color mode when returning to the original design', async () => {
    await mount('garden');

    expect(colorMode()).toBeDisabled();

    await userEvent.selectOptions(styleSelect(), 'default');

    expect(colorMode()).toBeEnabled();
    expect(colorMode()).toBeVisible();
    expect(sounds()).not.toBeVisible();
  });

  it('warns that increased contrast turns off the colors of the style', async () => {
    await mount('default');
    await userEvent.click(ctx.screen.getByLabelText('Increase contrast'));

    expect(warning()).not.toBeVisible();

    await userEvent.selectOptions(styleSelect(), 'garden');

    expect(warning()).toBeVisible();

    await userEvent.click(ctx.screen.getByLabelText('Increase contrast'));

    expect(warning()).not.toBeVisible();
  });

  it('only considers the contrast matching the style in automatic color mode', async () => {
    await mount('garden', 'sync_with_os');
    await userEvent.click(ctx.screen.getByLabelText('Force dark contrast'));

    expect(warning()).not.toBeVisible();

    await userEvent.selectOptions(styleSelect(), 'aquarium');

    expect(warning()).toBeVisible();
  });
});
