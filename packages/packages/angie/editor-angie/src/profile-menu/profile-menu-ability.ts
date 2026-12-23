import { type AngieMcpSdk, registerProfileMenuAbility } from '@elementor/editor-angie-sdk';

import { isAngiePluginActive } from '../is-angie-plugin-active';
import { fetchSessionToken } from '../session-token';

/**
 * Registers the profile-menu slot app on the Core SDK.
 * Skipped while the Angie plugin is active, because that host owns the profile menu.
 *
 * @param sdk - Core Angie SDK instance that hosts the ability.
 */
export const ensureProfileMenuAbility = async ( sdk: AngieMcpSdk ): Promise< void > => {
  if ( isAngiePluginActive() ) {
    return;
  }

  await registerProfileMenuAbility( sdk, { refreshSessionInfo: fetchSessionToken } );
};
