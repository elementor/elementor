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

	it( 'should not render credits usage when plan is free', () => {
		// Act.
		const html = buildProfileMenuHtml( {
			user: { id: '1', email: 'free@example.com' },
			credits: { plan: 'free' },
		} );

		// Assert.
		expect( html ).toContain( 'free@example.com' );
		expect( html ).toContain( '>Free<' );
		expect( html ).not.toContain( 'Credits usage' );
		expect( html ).not.toContain( 'class="usage"' );
	} );

	it( 'should render exactly the CTAs returned by the service', () => {
		// Act.
		const html = buildProfileMenuHtml( {
			credits: {
				plan: 'advanced',
				used: 90,
				quota: 100,
				ctas: [
					{ type: 'buy_credits', url: 'https://go.elementor.com/buy/' },
					{ type: 'upgrade', url: 'https://go.elementor.com/upgrade/' },
				],
			},
		} );

		// Assert.
		expect( html ).toContain( 'href="https://go.elementor.com/buy/"' );
		expect( html ).toContain( '>Buy credits<' );
		expect( html ).toContain( 'href="https://go.elementor.com/upgrade/"' );
		expect( html ).toContain( '>Upgrade<' );
	} );

	it( 'should label the go_pro CTA as Go Pro', () => {
		// Act.
		const html = buildProfileMenuHtml( {
			credits: { plan: 'free', ctas: [ { type: 'go_pro', url: 'https://go.elementor.com/pro/' } ] },
		} );

		// Assert.
		expect( html ).toContain( '>Go Pro<' );
	} );

	it( 'should render no CTAs when the service returns none', () => {
		// Act.
		const html = buildProfileMenuHtml( { credits: { plan: 'advanced', used: 95, quota: 100, ctas: [] } } );

		// Assert.
		expect( html ).not.toContain( 'class="actions"' );
	} );

	it( 'should skip CTAs with unsafe urls', () => {
		// Act.
		const html = buildProfileMenuHtml( {
			credits: { plan: 'advanced', ctas: [ { type: 'upgrade', url: 'javascript:alert(1)' } ] },
		} );

		// Assert.
		expect( html ).not.toContain( 'javascript:' );
	} );

	it( 'should include ui/open-link handling for CTA links in the MCP app script', () => {
		// Act.
		const html = buildProfileMenuHtml( {
			credits: {
				used: 25,
				quota: 100,
				plan: 'one',
				ctas: [ { type: 'buy_credits', url: 'https://my.elementor.com/buy-credits/' } ],
			},
		} );

		// Assert.
		expect( html ).toContain( "method: 'ui/open-link'" );
		expect( html ).toContain( "event.target.closest( 'a.cta' )" );
		expect( html ).toContain( 'let nextId = 2' );
	} );
} );
