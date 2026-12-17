import { type BrowserContext, type Locator, type Page, expect } from '@playwright/test';

export const ONBOARDING_URL = '/wp-admin/admin.php?page=elementor-app#onboarding';

const FLOW_COOKIE = 'e2e_onboarding_flow';

export type FlowVariant = 'existing' | 'choice_after_theme' | 'choice_after_connect';

export type FlowConfig = {
	variant: FlowVariant;
	showWebsiteTemplates: boolean;
	showAgentReady: boolean;
	isMcpAvailable: boolean;
};

// The mu-plugin reads the cookie as base64url (no padding): those chars survive the cookie round-trip and PHP's
// automatic urldecode of $_COOKIE, unlike standard base64's `+`.
const toBase64Url = ( value: string ): string =>
	Buffer.from( value, 'utf8' ).toString( 'base64' ).replace( /\+/g, '-' ).replace( /\//g, '_' ).replace( /=+$/, '' );

export const setFlowConfigCookie = async ( context: BrowserContext, baseURL: string, config: FlowConfig ): Promise<void> => {
	await context.addCookies( [ { name: FLOW_COOKIE, value: toBase64Url( JSON.stringify( config ) ), url: baseURL } ] );
};

export const stepLocator = ( page: Page, pageId: string ): Locator => page.locator( `.e-onboarding__page-${ pageId }` );

export const expectStep = async ( page: Page, pageId: string ): Promise<void> => {
	await expect( stepLocator( page, pageId ) ).toBeVisible();
};

// Opens the wizard at Account with the given flow pinned. The cookie must be set before the page loads: the flow
// config is read server-side while the admin page renders, so page.route cannot intercept it.
export const openOnboarding = async ( page: Page, context: BrowserContext, baseURL: string, config: FlowConfig ): Promise<void> => {
	await setFlowConfigCookie( context, baseURL, config );
	await page.goto( ONBOARDING_URL );
	await expectStep( page, 'account' );
};

// The Back button reuses `type="skip"` (back-button.js renders <Button type="skip" />), so it also carries
// `e-onboarding__button-skip` and renders before the real Skip in the footer. Exclude it, or `.first()` hits Back.
export const skipButton = ( page: Page, pageId: string ): Locator =>
	stepLocator( page, pageId ).locator( '.e-onboarding__button-skip:not(.e-onboarding__button-back)' );

export const backButton = ( page: Page ): Locator => page.locator( '.e-onboarding__button-back' );

// The primary (action) button of a step, e.g. Hello's "Continue with Hello Theme".
export const actionButton = ( page: Page, pageId: string ): Locator =>
	stepLocator( page, pageId ).locator( '.e-onboarding__button-action' );

// Back is rendered on its own row (`.e-onboarding__footer-back`) below the footer, never inside the footer row.
export const footerBackLink = ( page: Page ): Locator =>
	page.locator( '.e-onboarding__footer-back .e-onboarding__button-back' );

export const footerRowBackButton = ( page: Page ): Locator =>
	page.locator( '.e-onboarding__footer .e-onboarding__button-back' );

// Skip the current step and assert the wizard lands on the expected next step.
export const skipTo = async ( page: Page, fromPageId: string, toPageId: string ): Promise<void> => {
	await skipButton( page, fromPageId ).click();
	await expectStep( page, toPageId );
};

export const back = async ( page: Page, toPageId: string ): Promise<void> => {
	await backButton( page ).click();
	await expectStep( page, toPageId );
};

// Choose Path cards are `a.e-onboarding__card`; their title is in `.e-onboarding__card-text`.
export const CARD_CONNECT_AI = 'Connect an AI tool';
export const CARD_AGENT_READINESS = 'Check Agent Readiness';
export const CARD_CONTINUE_SETUP = 'Continue setup';

export const choosePathCard = ( page: Page, title: string ): Locator =>
	stepLocator( page, 'choosePath' ).locator( 'a.e-onboarding__card', { hasText: title } );

export const continueSetup = async ( page: Page, toPageId: string ): Promise<void> => {
	await choosePathCard( page, CARD_CONTINUE_SETUP ).click();
	await expectStep( page, toPageId );
};

export const realProgressBar = ( page: Page ): Locator =>
	page.locator( '.e-onboarding__progress-bar:not(.e-onboarding__progress-bar--placeholder)' );

export const progressBarPlaceholder = ( page: Page ): Locator =>
	page.locator( '.e-onboarding__progress-bar--placeholder' );

// The Website Templates card on Good to go links to the Kit Library. Match the href, not the copy: the Good to go
// copy experiment (401) rewrites this card's text at random when enabled, but every variant keeps the kit-library
// link, so a text match could both miss the card (false green on the negative checks) and flake on the positive one.
export const websiteTemplatesCard = ( page: Page ): Locator =>
	stepLocator( page, 'goodToGo' ).locator( 'a.e-onboarding__card[href*="kit-library"]' );
