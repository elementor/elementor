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

	it( 'should render the Upgrade CTA only when quota is fully consumed', () => {
		// Arrange.
		const upgradeUrl = 'https://my.elementor.com/upgrade-angie/';

		// Act.
		const exhaustedHtml = buildProfileMenuHtml( {
			credits: { used: 100, quota: 100, plan: 'advanced', upgradeUrl },
		} );
		const partialHtml = buildProfileMenuHtml( {
			credits: { used: 50, quota: 100, plan: 'advanced', upgradeUrl },
		} );

		// Assert.
		expect( exhaustedHtml ).toContain( `href="${ upgradeUrl }"` );
		expect( exhaustedHtml ).toContain( '>Upgrade<' );
		expect( partialHtml ).not.toContain( '>Upgrade<' );
	} );

	it( 'should render the Buy credits CTA when topupUrl is provided', () => {
		// Arrange.
		const topupUrl = 'https://my.elementor.com/buy-credits/';

		// Act.
		const html = buildProfileMenuHtml( {
			credits: { used: 85, quota: 100, plan: 'advanced', topupUrl },
		} );

		// Assert.
		expect( html ).toContain( `href="${ topupUrl }"` );
		expect( html ).toContain( '>Buy credits<' );
	} );

	it( 'should render both Upgrade and Buy credits CTAs when quota is exhausted and both URLs are provided', () => {
		// Act.
		const html = buildProfileMenuHtml( {
			credits: {
				used: 100,
				quota: 100,
				plan: 'advanced',
				upgradeUrl: 'https://my.elementor.com/upgrade-angie/',
				topupUrl: 'https://my.elementor.com/buy-credits/',
			},
		} );

		// Assert.
		expect( html ).toContain( '>Upgrade<' );
		expect( html ).toContain( '>Buy credits<' );
	} );

	it( 'should include ui/open-link handling for CTA links in the MCP app script', () => {
		// Act.
		const html = buildProfileMenuHtml( {
			credits: {
				used: 25,
				quota: 100,
				plan: 'one',
				topupUrl: 'https://my.elementor.com/buy-credits/',
			},
		} );

		// Assert.
		expect( html ).toContain( "method: 'ui/open-link'" );
		expect( html ).toContain( "event.target.closest( 'a.cta' )" );
		expect( html ).toContain( 'let nextId = 2' );
	} );

	it( 'should ignore unsafe non-https CTA URLs', () => {
		// Act.
		const html = buildProfileMenuHtml( {
			credits: {
				used: 100,
				quota: 100,
				plan: 'advanced',
				upgradeUrl: 'javascript:alert(1)',
				topupUrl: 'http://insecure.example/buy-credits/',
			},
		} );

		// Assert.
		expect( html ).not.toContain( 'javascript:' );
		expect( html ).not.toContain( 'http://insecure' );
		expect( html ).not.toContain( '>Upgrade<' );
		expect( html ).not.toContain( '>Buy credits<' );
	} );

	describe( 'upgrade paths', () => {
		const urls = { upgradeUrl: 'https://go.example/upgrade', topupUrl: 'https://go.example/topup' };

		it.each( [
			[ 'free', 100, true, false ],
			[ 'free', 90, false, false ],
			[ 'advanced', 79, false, false ],
			[ 'advanced', 80, true, true ],
			[ 'advanced', 100, true, true ],
			[ 'one', 79, false, false ],
			[ 'one', 80, false, true ],
			[ 'one', 100, false, true ],
		] )( 'should render CTAs for %s at %i%%', ( plan, used, hasUpgrade, hasTopup ) => {
			// Act.
			const html = buildProfileMenuHtml( { credits: { plan, used, quota: 100, ...urls } } );

			// Assert.
			expect( html.includes( 'class="cta cta--upgrade' ) ).toBe( hasUpgrade );
			expect( html.includes( 'Buy credits' ) ).toBe( hasTopup );
		} );

		it( 'should hide credit numbers and the bar on the free plan', () => {
			// Act.
			const html = buildProfileMenuHtml( { credits: { plan: 'free', used: 100, quota: 100, ...urls } } );

			// Assert.
			expect( html ).not.toContain( 'Credits usage' );
			expect( html ).toContain( 'Go Pro' );
		} );
	} );
} );
