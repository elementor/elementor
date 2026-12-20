import { expect } from '@playwright/test';
import { parallelTest as test } from '../../../../../parallelTest';
import WpAdminPage from '../../../../../pages/wp-admin-page';
import {
	type FlowConfig,
	CARD_AGENT_READINESS,
	CARD_CONNECT_AI,
	CARD_CONTINUE_SETUP,
	ONBOARDING_URL,
	actionButton,
	back,
	backButton,
	choosePathCard,
	continueSetup,
	expectStep,
	footerBackLink,
	footerRowBackButton,
	openOnboarding,
	progressBarPlaceholder,
	realProgressBar,
	setFlowConfigCookie,
	skipTo,
	stepLocator,
	websiteTemplatesCard,
} from './legacy-onboarding-utils';

// Covers the legacy onboarding wizard (`e_onboarding` off) and its Choose Path flows. The flow config is forced by the
// `onboarding-flow-config.php` mu-plugin via a cookie, so no spec reads the real Editor Assets CDN. Every test sets the
// full config through the cookie (including Existing) and its own theme; step order/Back come from the jest matrix in
// app/modules/onboarding/assets/js/utils/flow.test.js.

const NON_HELLO_THEME = 'twentytwentyfive';
const HELLO_THEME = 'hello-elementor';

const flow = ( overrides: Partial< FlowConfig > & Pick< FlowConfig, 'variant' > ): FlowConfig => ( {
	showWebsiteTemplates: true,
	showAgentReady: false,
	isMcpAvailable: true,
	...overrides,
} );

test.describe( 'Onboarding Choose Path (legacy wizard) @onboarding', () => {
	let originalActiveTheme: string;

	test.beforeAll( async ( { browser, apiRequests }, testInfo ) => {
		const context = await browser.newContext();
		const page = await context.newPage();
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		originalActiveTheme = await wpAdmin.getActiveTheme();
		// The Choose Path flows live in the legacy wizard; the new onboarding (`e_onboarding`) is a different app.
		await wpAdmin.setExperiments( { e_onboarding: false } );
		await page.close();
		await context.close();
	} );

	test.afterAll( async ( { browser, apiRequests }, testInfo ) => {
		const context = await browser.newContext();
		const page = await context.newPage();
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		await wpAdmin.activateTheme( originalActiveTheme );
		await wpAdmin.resetExperiments();
		await page.close();
		await context.close();
	} );

	// Each test pins its own theme so an earlier "Continue with Hello" activation never leaks into the next test.
	test.beforeEach( async ( { page, apiRequests }, testInfo ) => {
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		await wpAdmin.activateTheme( NON_HELLO_THEME );
	} );

	// Case: Existing — steps as before, progress bar visible, no Choose Path, no Back. Website Templates present.
	test( 'Existing flow: progress bar shown, no Choose Path, no Back', async ( { page, context, baseURL } ) => {
		await openOnboarding( page, context, baseURL, flow( { variant: 'existing' } ) );

		await expect( realProgressBar( page ) ).toBeVisible();
		await expect( backButton( page ) ).toHaveCount( 0 );
		await expect( stepLocator( page, 'choosePath' ) ).toHaveCount( 0 );

		await skipTo( page, 'account', 'hello' );
		await expect( realProgressBar( page ) ).toBeVisible();
		await skipTo( page, 'hello', 'chooseFeatures' );
		await skipTo( page, 'chooseFeatures', 'goodToGo' );

		await expect( websiteTemplatesCard( page ) ).toBeVisible();
		await expect( stepLocator( page, 'choosePath' ) ).toHaveCount( 0 );
		await expect( backButton( page ) ).toHaveCount( 0 );
	} );

	// Case: choice_after_connect (Hello inactive) — Choose Path shows both cards, progress bar hidden, Continue setup.
	test( 'choice_after_connect: both cards, progress bar hidden, Continue setup goes to Hello', async ( { page, context, baseURL } ) => {
		await openOnboarding( page, context, baseURL, flow( { variant: 'choice_after_connect', showAgentReady: true } ) );

		await skipTo( page, 'account', 'choosePath' );
		// The choice flows replace the progress bar with an empty aria-hidden spacer, so assert the real bar is gone
		// and the placeholder is present (it has no size, so it is never "visible").
		await expect( progressBarPlaceholder( page ) ).toBeAttached();
		await expect( realProgressBar( page ) ).toHaveCount( 0 );
		await expect( choosePathCard( page, CARD_CONNECT_AI ) ).toBeVisible();
		await expect( choosePathCard( page, CARD_AGENT_READINESS ) ).toBeVisible();
		await expect( choosePathCard( page, CARD_CONTINUE_SETUP ) ).toBeVisible();

		await continueSetup( page, 'hello' );
	} );

	// Case: choice_after_connect — Skip on Choose Path reaches the same next step as Continue setup.
	test( 'choice_after_connect: Skip on Choose Path goes to Hello', async ( { page, context, baseURL } ) => {
		await openOnboarding( page, context, baseURL, flow( { variant: 'choice_after_connect', showAgentReady: true } ) );

		await skipTo( page, 'account', 'choosePath' );
		await skipTo( page, 'choosePath', 'hello' );
	} );

	// Case: choice_after_theme (Hello inactive) — Choose Path comes after Hello; progress bar hidden; Continue setup.
	test( 'choice_after_theme: Choose Path after Hello, progress bar hidden, Continue setup goes to Choose Features', async ( { page, context, baseURL } ) => {
		await openOnboarding( page, context, baseURL, flow( { variant: 'choice_after_theme', showAgentReady: true } ) );

		await expect( progressBarPlaceholder( page ) ).toBeAttached();
		await expect( realProgressBar( page ) ).toHaveCount( 0 );
		await skipTo( page, 'account', 'hello' );
		await skipTo( page, 'hello', 'choosePath' );
		await expect( choosePathCard( page, CARD_CONNECT_AI ) ).toBeVisible();
		await expect( choosePathCard( page, CARD_AGENT_READINESS ) ).toBeVisible();

		await continueSetup( page, 'chooseFeatures' );
	} );

	// Case: the MCP card and the Agent Readiness card link into wp-admin (target _top); check the hrefs, not the pages.
	// Both choice variants reach these exits (ED-26800), and the Agent Readiness link carries flow_variant, so cover
	// both: choice_after_connect reaches Choose Path straight from Account, choice_after_theme reaches it through Hello.
	for ( const variant of [ 'choice_after_connect', 'choice_after_theme' ] as const ) {
		test( `Choose Path cards link to the MCP and Agent Readiness admin pages (${ variant })`, async ( { page, context, baseURL } ) => {
			await openOnboarding( page, context, baseURL, flow( { variant, showAgentReady: true } ) );

			if ( 'choice_after_theme' === variant ) {
				await skipTo( page, 'account', 'hello' );
				await skipTo( page, 'hello', 'choosePath' );
			} else {
				await skipTo( page, 'account', 'choosePath' );
			}

			await expect( choosePathCard( page, CARD_CONNECT_AI ) ).toHaveAttribute( 'href', /page=elementor-mcp/ );
			await expect( choosePathCard( page, CARD_CONNECT_AI ) ).toHaveAttribute( 'target', '_top' );
			await expect( choosePathCard( page, CARD_AGENT_READINESS ) ).toHaveAttribute(
				'href',
				new RegExp( `page=elementor-agents-ready.*source=onboarding.*flow_variant=${ variant }` ),
			);
			await expect( choosePathCard( page, CARD_AGENT_READINESS ) ).toHaveAttribute( 'target', '_top' );
		} );
	}

	// Case: Back across the whole choice_after_connect flow, all the way to Account; Account has no Back.
	test( 'choice_after_connect: Back walks every step back to Account', async ( { page, context, baseURL } ) => {
		await openOnboarding( page, context, baseURL, flow( { variant: 'choice_after_connect', showAgentReady: true } ) );

		await skipTo( page, 'account', 'choosePath' );
		await skipTo( page, 'choosePath', 'hello' );
		await skipTo( page, 'hello', 'chooseFeatures' );
		await skipTo( page, 'chooseFeatures', 'goodToGo' );

		await back( page, 'chooseFeatures' );
		await back( page, 'hello' );
		await back( page, 'choosePath' );
		await back( page, 'account' );
		await expect( backButton( page ) ).toHaveCount( 0 );
	} );

	// Case: Back across the whole choice_after_theme flow, all the way to Account; Account has no Back.
	test( 'choice_after_theme: Back walks every step back to Account', async ( { page, context, baseURL } ) => {
		await openOnboarding( page, context, baseURL, flow( { variant: 'choice_after_theme', showAgentReady: true } ) );

		await skipTo( page, 'account', 'hello' );
		await skipTo( page, 'hello', 'choosePath' );
		await skipTo( page, 'choosePath', 'chooseFeatures' );
		await skipTo( page, 'chooseFeatures', 'goodToGo' );

		await back( page, 'chooseFeatures' );
		await back( page, 'choosePath' );
		await back( page, 'hello' );
		await back( page, 'account' );
		await expect( backButton( page ) ).toHaveCount( 0 );
	} );

	// Case: Hello already active, choice_after_connect — Hello is skipped forward and on Back.
	test( 'choice_after_connect with Hello active: Hello is skipped forward and on Back', async ( { page, context, baseURL, apiRequests }, testInfo ) => {
		await new WpAdminPage( page, testInfo, apiRequests ).activateTheme( HELLO_THEME );
		await openOnboarding( page, context, baseURL, flow( { variant: 'choice_after_connect', showAgentReady: true } ) );

		await skipTo( page, 'account', 'choosePath' );
		await skipTo( page, 'choosePath', 'chooseFeatures' );
		await skipTo( page, 'chooseFeatures', 'goodToGo' );

		await back( page, 'chooseFeatures' );
		await back( page, 'choosePath' );
		await back( page, 'account' );
	} );

	// Case: Hello already active, choice_after_theme — Hello is skipped forward and on Back.
	test( 'choice_after_theme with Hello active: Hello is skipped forward and on Back', async ( { page, context, baseURL, apiRequests }, testInfo ) => {
		await new WpAdminPage( page, testInfo, apiRequests ).activateTheme( HELLO_THEME );
		await openOnboarding( page, context, baseURL, flow( { variant: 'choice_after_theme', showAgentReady: true } ) );

		await skipTo( page, 'account', 'choosePath' );
		await skipTo( page, 'choosePath', 'chooseFeatures' );
		await skipTo( page, 'chooseFeatures', 'goodToGo' );

		await back( page, 'chooseFeatures' );
		await back( page, 'choosePath' );
		await back( page, 'account' );
	} );

	// Case: Hello already active, choice_after_connect — the browser Back button skips the auto-skipped Hello. Hello
	// auto-skips with history.replace, so Back from Choose Features must land on Choose Path, not bounce off Hello.
	test( 'choice_after_connect with Hello active: the browser Back button skips the auto-skipped Hello', async ( { page, context, baseURL, apiRequests }, testInfo ) => {
		await new WpAdminPage( page, testInfo, apiRequests ).activateTheme( HELLO_THEME );
		await openOnboarding( page, context, baseURL, flow( { variant: 'choice_after_connect', showAgentReady: true } ) );

		await skipTo( page, 'account', 'choosePath' );
		await skipTo( page, 'choosePath', 'chooseFeatures' );

		await page.goBack();
		await expectStep( page, 'choosePath' );
	} );

	// Case: Continue with Hello from inside a Choose Path flow. Hello is installed on the test site but inactive, so
	// the action activates it (not a fresh wp.org install) and moves on to Choose Features; because Hello was handled
	// this session it no longer auto-skips, so Back returns to the now-activated Hello step instead of bouncing past it.
	test( 'choice_after_connect: Continue with Hello activates it and keeps Hello reachable on Back', async ( { page, context, baseURL } ) => {
		await openOnboarding( page, context, baseURL, flow( { variant: 'choice_after_connect', showAgentReady: true } ) );

		await skipTo( page, 'account', 'choosePath' );
		await continueSetup( page, 'hello' );

		await actionButton( page, 'hello' ).click();
		await expectStep( page, 'chooseFeatures' );

		await back( page, 'hello' );
		await expectStep( page, 'hello' );
	} );

	// Case: Choose Path without MCP (isMcpAvailable:false, showAgentReady:true) — Agent Readiness + Continue, no MCP card.
	test( 'Choose Path without MCP: Agent Readiness and Continue only', async ( { page, context, baseURL } ) => {
		await openOnboarding( page, context, baseURL, flow( { variant: 'choice_after_connect', showAgentReady: true, isMcpAvailable: false } ) );

		await skipTo( page, 'account', 'choosePath' );
		await expect( choosePathCard( page, CARD_CONNECT_AI ) ).toHaveCount( 0 );
		await expect( choosePathCard( page, CARD_AGENT_READINESS ) ).toBeVisible();
		await expect( choosePathCard( page, CARD_CONTINUE_SETUP ) ).toBeVisible();
	} );

	// Case: Bypass (isMcpAvailable:false, showAgentReady:false) — Choose Path never appears, forward or on Back.
	test( 'Bypass: Choose Path is skipped forward and on Back', async ( { page, context, baseURL } ) => {
		await openOnboarding( page, context, baseURL, flow( { variant: 'choice_after_connect', showAgentReady: false, isMcpAvailable: false } ) );

		await skipTo( page, 'account', 'hello' );
		await expect( stepLocator( page, 'choosePath' ) ).toHaveCount( 0 );
		await skipTo( page, 'hello', 'chooseFeatures' );
		await skipTo( page, 'chooseFeatures', 'goodToGo' );

		await back( page, 'chooseFeatures' );
		await back( page, 'hello' );
		await back( page, 'account' );
		await expect( stepLocator( page, 'choosePath' ) ).toHaveCount( 0 );
	} );

	// Case: Back sits on its own row below the footer, never inside the footer row (so it no longer shifts the
	// primary action, Skip, footnote or notice).
	test( 'Back renders on its own row below the footer, not inside it', async ( { page, context, baseURL } ) => {
		await openOnboarding( page, context, baseURL, flow( { variant: 'choice_after_connect', showAgentReady: true } ) );

		await skipTo( page, 'account', 'choosePath' );

		await expect( footerBackLink( page ) ).toBeVisible();
		await expect( footerRowBackButton( page ) ).toHaveCount( 0 );
	} );

	// Case: on a narrow (mobile) viewport the Back row stays its own row below the footer and centers.
	test( 'Back row renders on its own row and centers on a mobile viewport', async ( { page, context, baseURL } ) => {
		await page.setViewportSize( { width: 375, height: 800 } );
		await openOnboarding( page, context, baseURL, flow( { variant: 'choice_after_connect', showAgentReady: true } ) );

		await skipTo( page, 'account', 'choosePath' );

		await expect( footerBackLink( page ) ).toBeVisible();
		await expect( footerRowBackButton( page ) ).toHaveCount( 0 );
		await expect( page.locator( '.e-onboarding__footer-back' ) ).toHaveCSS( 'justify-content', 'center' );
	} );

	// Case: Bypass in choice_after_theme (no MCP, no Agent Readiness) — Choose Path never appears after Hello.
	test( 'Bypass (choice_after_theme): Choose Path is skipped after Hello, forward and on Back', async ( { page, context, baseURL } ) => {
		await openOnboarding( page, context, baseURL, flow( { variant: 'choice_after_theme', showAgentReady: false, isMcpAvailable: false } ) );

		await skipTo( page, 'account', 'hello' );
		await skipTo( page, 'hello', 'chooseFeatures' );
		await expect( stepLocator( page, 'choosePath' ) ).toHaveCount( 0 );

		await back( page, 'hello' );
		await back( page, 'account' );
		await expect( stepLocator( page, 'choosePath' ) ).toHaveCount( 0 );
	} );

	// Case: a direct Choose Path URL in the existing flow redirects to Account (choose-path.js navigates away when the
	// flow is not a Choose Path flow), so the step is never reachable by URL when it is not part of the flow.
	test( 'Existing flow: a direct Choose Path URL redirects to Account', async ( { page, context, baseURL } ) => {
		await setFlowConfigCookie( context, baseURL, flow( { variant: 'existing' } ) );
		await page.goto( `${ ONBOARDING_URL }/choosePath` );

		await expectStep( page, 'account' );
		await expect( stepLocator( page, 'choosePath' ) ).toHaveCount( 0 );
	} );

	// Case: showWebsiteTemplates:false — Existing variant has no Website Templates option on the last step.
	test( 'Existing: no Website Templates option when showWebsiteTemplates is false', async ( { page, context, baseURL } ) => {
		await openOnboarding( page, context, baseURL, flow( { variant: 'existing', showWebsiteTemplates: false } ) );

		await skipTo( page, 'account', 'hello' );
		await skipTo( page, 'hello', 'chooseFeatures' );
		await skipTo( page, 'chooseFeatures', 'goodToGo' );

		await expect( websiteTemplatesCard( page ) ).toHaveCount( 0 );
	} );

	// Case: showWebsiteTemplates:false — choice_after_connect has no Website Templates option on the last step.
	test( 'choice_after_connect: no Website Templates option when showWebsiteTemplates is false', async ( { page, context, baseURL } ) => {
		await openOnboarding( page, context, baseURL, flow( { variant: 'choice_after_connect', showAgentReady: true, showWebsiteTemplates: false } ) );

		await skipTo( page, 'account', 'choosePath' );
		await skipTo( page, 'choosePath', 'hello' );
		await skipTo( page, 'hello', 'chooseFeatures' );
		await skipTo( page, 'chooseFeatures', 'goodToGo' );

		await expect( websiteTemplatesCard( page ) ).toHaveCount( 0 );
	} );

	// Case: showWebsiteTemplates:false — choice_after_theme has no Website Templates option on the last step.
	test( 'choice_after_theme: no Website Templates option when showWebsiteTemplates is false', async ( { page, context, baseURL } ) => {
		await openOnboarding( page, context, baseURL, flow( { variant: 'choice_after_theme', showAgentReady: true, showWebsiteTemplates: false } ) );

		await skipTo( page, 'account', 'hello' );
		await skipTo( page, 'hello', 'choosePath' );
		await skipTo( page, 'choosePath', 'chooseFeatures' );
		await skipTo( page, 'chooseFeatures', 'goodToGo' );

		await expect( websiteTemplatesCard( page ) ).toHaveCount( 0 );
	} );
} );
