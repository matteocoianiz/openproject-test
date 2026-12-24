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

import { Controller } from '@hotwired/stimulus';

export default class LookAndFeelController extends Controller {
  static targets = [
    'visualStyleSelect',
    'visualStyleOptions',
    'themeSelect',
    'autoThemeContrast',
    'singleThemeContrast',
    'forceLightContrast',
    'forceDarkContrast',
    'increaseContrast',
    'contrastWarning',
  ];

  static values = { styleColorModes: Object };

  declare visualStyleSelectTarget:HTMLSelectElement;
  declare visualStyleOptionsTarget:HTMLElement;
  declare themeSelectTarget:HTMLSelectElement;
  declare autoThemeContrastTarget:HTMLElement;
  declare singleThemeContrastTarget:HTMLElement;
  declare forceLightContrastTarget:HTMLInputElement;
  declare forceDarkContrastTarget:HTMLInputElement;
  declare increaseContrastTarget:HTMLInputElement;
  declare contrastWarningTarget:HTMLElement;
  declare styleColorModesValue:Record<string, 'light'|'dark'>;

  private syncWithOsValue = 'sync_with_os';

  connect() {
    this.updateVisualStyleOptions();
    this.toggleOptionGroups();
  }

  updateVisualStyleOptions() {
    const isDefault = this.visualStyleSelectTarget.value === 'default';

    this.toggleElementVisibility(this.visualStyleOptionsTarget, !isDefault);
    // Disabled fields are not submitted, so the stored color mode is back once the style is reset.
    this.themeSelectTarget.disabled = !isDefault;
    this.toggleElementVisibility(this.themeSelectTarget, isDefault);
    this.updateContrastWarning();
  }

  updateContrastWarning() {
    const colorMode = this.styleColorModesValue[this.visualStyleSelectTarget.value];

    this.contrastWarningTarget.hidden = !colorMode || !this.contrastInputFor(colorMode).checked;
  }

  updateContrastOptions() {
    this.toggleOptionGroups();
  }

  private get isSyncWithOs() {
    return this.themeSelectTarget.value === this.syncWithOsValue;
  }

  private contrastInputFor(colorMode:'light'|'dark') {
    if (!this.isSyncWithOs) {
      return this.increaseContrastTarget;
    }

    return colorMode === 'dark' ? this.forceDarkContrastTarget : this.forceLightContrastTarget;
  }

  private toggleOptionGroups() {
    const { isSyncWithOs } = this;

    this.toggleElementVisibility(this.autoThemeContrastTarget, isSyncWithOs);
    this.toggleElementVisibility(this.singleThemeContrastTarget, !isSyncWithOs);
  }

  private toggleElementVisibility(targetElement:HTMLElement, shouldShow:boolean) {
    const container = targetElement.closest<HTMLElement>('.FormControl-check-group-wrap, .FormControl')
      ?? targetElement.closest<HTMLElement>('[data-view-component="true"]');
    if (container) {
      container.hidden = !shouldShow;
    }
  }
}
