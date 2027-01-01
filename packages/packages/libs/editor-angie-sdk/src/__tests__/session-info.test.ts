import { getAngieSessionInfo, resetAngieSessionInfoForTests } from '../session-info';
import { clearAngieSessionRefusal, getAngieSessionRefusal } from '../session-refusal';
import { fetchAngieSessionToken } from '../session-token';

describe( 'angie session info', () => {
	afterEach( () => {
		resetAngieSessionInfoForTests();
		clearAngieSessionRefusal();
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

	it.each( [
		[ 403, 'quota_reached_trial', 'out-of-credits' ],
		[ 403, 'angie_subscription_required', 'subscription-required' ],
		[ 401, undefined, 'not-connected' ],
		[ 400, 'invalid_connect_data', 'reconnect' ],
		[ 400, 'unknown_app', 'unavailable' ],
		[ 429, undefined, 'unavailable' ],
		[ 503, undefined, 'unavailable' ],
	] )( 'should map %i %s to the %s refusal', async ( status, reason, expected ) => {
		// Arrange.
		const code = status === 401 ? 'elementor_angie_not_connected' : 'elementor_angie_session_token_failed';
		const error = { response: { status, data: { code, data: { reason } } } };
		const post = jest.fn().mockRejectedValue( error );

		// Act.
		await expect( fetchAngieSessionToken( 'app', post ) ).rejects.toBe( error );

		// Assert.
		expect( getAngieSessionRefusal() ).toEqual( { type: expected, ctas: [] } );
	} );

	it( 'should keep the ctas from a refusal body', async () => {
		// Arrange.
		const ctas = [ { type: 'upgrade', url: 'https://go.elementor.com/upgrade/' } ];
		const error = { response: { status: 403, data: { data: { reason: 'quota_reached_trial', ctas } } } };

		// Act.
		await expect( fetchAngieSessionToken( 'app', jest.fn().mockRejectedValue( error ) ) ).rejects.toBe( error );

		// Assert.
		expect( getAngieSessionRefusal()?.ctas ).toEqual( ctas );
	} );
} );
