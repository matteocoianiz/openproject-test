# frozen_string_literal: true

#-- copyright
# OpenProject is an open source project management software.
# Copyright (C) the OpenProject GmbH
#
# This program is free software; you can redistribute it and/or
# modify it under the terms of the GNU General Public License version 3.
#
# OpenProject is a fork of ChiliProject, which is a fork of Redmine. The copyright follows:
# Copyright (C) 2006-2013 Jean-Philippe Lang
# Copyright (C) 2010-2013 the ChiliProject Team
#
# This program is free software; you can redistribute it and/or
# modify it under the terms of the GNU General Public License
# as published by the Free Software Foundation; either version 2
# of the License, or (at your option) any later version.
#
# This program is distributed in the hope that it will be useful,
# but WITHOUT ANY WARRANTY; without even the implied warranty of
# MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
# GNU General Public License for more details.
#
# You should have received a copy of the GNU General Public License
# along with this program. If not, see <https://www.gnu.org/licenses/>.
#
# See COPYRIGHT and LICENSE files for more details.
#++

require "spec_helper"

RSpec.describe "Visual style preference", :skip_csrf, type: :rails_request do
  let(:user) { create(:user, preferences: { theme: "light" }) }

  before { login_as user }

  it "saves the style and applies it to the body" do
    patch "/my/settings", params: { pref: { visual_style: "aquarium", page_animations: "0", interface_sounds: "1" } }

    expect(user.pref.reload).to have_attributes(visual_style: "aquarium", theme: "light")

    get "/my/interface"

    expect(page).to have_css(
      "body[data-visual-style='aquarium'][data-color-mode='dark'][data-dark-theme='dark']" \
      "[data-page-animations='false'][data-interface-sounds='true']"
    )
  end

  it "starts with the original design, switches to Garden party and back" do
    get "/my/interface"

    expect(page).to have_select("pref[visual_style]", selected: "OpenProject default")
    expect(page).to have_no_css("body[data-visual-style]")

    patch "/my/settings", params: { pref: { visual_style: "garden" } }
    get "/my/interface"

    expect(page).to have_select("pref[visual_style]", selected: "Garden party")
    expect(page).to have_css("body[data-visual-style='garden']")

    patch "/my/settings", params: { pref: { visual_style: "default" } }
    get "/my/interface"

    expect(page).to have_no_css("body[data-visual-style]")
  end

  it "links to the setting from the user menu" do
    get "/my/account"

    expect(page).to have_css("#op-app-header--user-menu-list a[href$='/my/interface']",
                             text: "Look and feel", visible: :all)
  end

  it "rejects an unknown style" do
    patch "/my/settings", params: { pref: { visual_style: "unknown" } }

    expect(user.pref.reload.visual_style).to eq("default")
  end

  it "leaves the body untouched with the default style" do
    get "/my/interface"

    expect(page).to have_no_css("body[data-visual-style]")
    expect(page).to have_css("body[data-color-mode='light'][data-light-theme='light']")
  end
end
