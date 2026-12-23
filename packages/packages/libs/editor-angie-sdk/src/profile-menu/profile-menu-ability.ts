import { type AngieLocalServerConfig, type AngieMcpSdk } from '@elementor-external/angie-sdk';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

import { getAngieSessionInfo } from '../session-info';
import { buildProfileMenuHtml } from './profile-menu-html';

const PROFILE_MENU_SERVER_NAME = 'elementor-editor-profile-menu';
const PROFILE_MENU_SERVER_VERSION = '1.0.0';
const PROFILE_MENU_RESOURCE_URI = `ui://${ PROFILE_MENU_SERVER_NAME }/profile`;
const MCP_APP_MIME_TYPE = 'text/html;profile=mcp-app';
const PROFILE_MENU_PLACEMENT = 'profile-menu';

type RegisterProfileMenuAbilityOptions = {
  refreshSessionInfo?: () => Promise< unknown >;
};

export const registerProfileMenuAbility = async (
  sdk: AngieMcpSdk,
  options?: RegisterProfileMenuAbilityOptions
): Promise< void > => {
  const server = new McpServer( {
    name: PROFILE_MENU_SERVER_NAME,
    version: PROFILE_MENU_SERVER_VERSION,
  } );

  server.registerResource(
    'profile',
    PROFILE_MENU_RESOURCE_URI,
    {
      title: 'Profile',
      mimeType: MCP_APP_MIME_TYPE,
      _meta: { ui: { placement: PROFILE_MENU_PLACEMENT } },
    },
    async () => {
      if ( options?.refreshSessionInfo ) {
        try {
          await options.refreshSessionInfo();
        } catch {}
      }

      return {
        contents: [
          {
            uri: PROFILE_MENU_RESOURCE_URI,
            mimeType: MCP_APP_MIME_TYPE,
            text: buildProfileMenuHtml( getAngieSessionInfo() ?? {} ),
          },
        ],
      };
    }
  );

  await sdk.registerLocalServer( {
    name: PROFILE_MENU_SERVER_NAME,
    version: PROFILE_MENU_SERVER_VERSION,
    description: 'Shows the signed-in user and AI credits usage in the Angie profile menu',
    server: server as unknown as AngieLocalServerConfig[ 'server' ],
    capabilities: { resources: {} },
  } );
};
