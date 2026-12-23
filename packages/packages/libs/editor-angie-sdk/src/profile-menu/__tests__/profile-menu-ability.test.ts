import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

import {
  getAngieSessionInfo,
  resetAngieSessionInfoForTests,
  setAngieSessionInfo,
} from '../../session-info';
import { registerProfileMenuAbility } from '../profile-menu-ability';

jest.mock( '@modelcontextprotocol/sdk/server/mcp.js' );

describe( 'registerProfileMenuAbility', () => {
  let readProfileResource: () => Promise< { contents: { text: string }[] } >;

  beforeEach( () => {
    resetAngieSessionInfoForTests();
    readProfileResource = async () => {
      throw new Error( 'profile resource handler was not registered' );
    };
    ( McpServer as jest.Mock ).mockImplementation( () => ( {
      registerResource: jest.fn( ( _name, _uri, _meta, handler ) => {
        readProfileResource = handler;
      } ),
    } ) );
  } );

  it( 'should refresh session info before building profile menu html', async () => {
    // Arrange.
    setAngieSessionInfo( { user: { id: '1', email: 'cached@example.com' } } );
    const refreshSessionInfo = jest.fn().mockImplementation( async () => {
      setAngieSessionInfo( { user: { id: '1', email: 'fresh@example.com' } } );
    } );
    const sdk = { registerLocalServer: jest.fn().mockResolvedValue( undefined ) };

    // Act.
    await registerProfileMenuAbility( sdk as never, { refreshSessionInfo } );
    const { contents } = await readProfileResource();

    // Assert.
    expect( refreshSessionInfo ).toHaveBeenCalled();
    expect( contents[ 0 ].text ).toContain( 'fresh@example.com' );
    expect( getAngieSessionInfo()?.user?.email ).toBe( 'fresh@example.com' );
  } );

  it( 'should use cached session info when refresh fails', async () => {
    // Arrange.
    setAngieSessionInfo( { user: { id: '1', email: 'cached@example.com' } } );
    const refreshSessionInfo = jest.fn().mockRejectedValue( new Error( 'network' ) );
    const sdk = { registerLocalServer: jest.fn().mockResolvedValue( undefined ) };

    // Act.
    await registerProfileMenuAbility( sdk as never, { refreshSessionInfo } );
    const { contents } = await readProfileResource();

    // Assert.
    expect( contents[ 0 ].text ).toContain( 'cached@example.com' );
  } );
} );
