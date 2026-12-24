import { getAngieSessionInfo, resetAngieSessionInfoForTests } from '../session-info';
import { fetchAngieSessionToken } from '../session-token';

describe( 'angie session info', () => {
	afterEach( () => {
		resetAngieSessionInfoForTests();
	} );

	it( 'should keep the user and credits from the session token response in memory', async () => {
		// Arrange.
		const user = { id: '1', email: 'user@example.com' };
		const credits = { used: 10, quota: 100, plan: 'one' };
		const post = jest.fn().mockResolvedValue( { token: 'token', user, credits } );

		// Act.
		const token = await fetchAngieSessionToken( 'app', post );

		// Assert.
		expect( token ).toBe( 'token' );
		expect( getAngieSessionInfo() ).toEqual( { user, credits } );
	} );
} );
