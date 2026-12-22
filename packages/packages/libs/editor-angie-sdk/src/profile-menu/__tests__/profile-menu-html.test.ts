import { buildProfileMenuHtml, getUsagePercent } from '../profile-menu-html';

describe( 'profile menu html', () => {
	it( 'should render the email and credits percentage', () => {
		// Act.
		const html = buildProfileMenuHtml( {
			user: { id: '1', email: 'user@example.com' },
			credits: { used: 25, quota: 100, plan: 'one' },
		} );

		// Assert.
		expect( html ).toContain( 'user@example.com' );
		expect( html ).toContain( 'Credits usage' );
		expect( html ).toContain( '25%' );
		expect( html ).toContain( '>One<' );
	} );

	it( 'should escape the email', () => {
		// Act.
		const html = buildProfileMenuHtml( { user: { id: '1', email: '<script>alert(1)</script>' } } );

		// Assert.
		expect( html ).not.toContain( '<script>alert(1)' );
		expect( html ).toContain( '&lt;script&gt;' );
	} );

	it( 'should cap the percentage and handle an empty quota', () => {
		// Assert.
		expect( getUsagePercent( 150, 100 ) ).toBe( 100 );
		expect( getUsagePercent( 5, 0 ) ).toBe( 0 );
	} );

	it( 'should show a small non-zero usage as counts instead of a percentage', () => {
		// Act.
		const html = buildProfileMenuHtml( { credits: { used: 3579, quota: 1450000, plan: 'one' } } );

		// Assert.
		expect( html ).toContain( '3,579 / 1,450,000' );
		expect( html ).not.toContain( '<1' );
	} );

	it( 'should show an empty state when there is no user or credits data yet', () => {
		// Act.
		const html = buildProfileMenuHtml( {} );

		// Assert.
		expect( html ).toContain( 'class="empty"' );
		expect( html ).not.toContain( 'Credits usage' );
	} );
} );
