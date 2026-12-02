import { type BrowserContext, expect, type Locator, type Page } from '@playwright/test';
import { parallelTest as test } from '../../../../parallelTest';
import type EditorPage from '../../../../pages/editor-page';
import WpAdminPage from '../../../../pages/wp-admin-page';
import DesignSystemPage from '../design-system/design-system-page';

const SIDEBAR_RAIL_EXPERIMENTS = {
	e_atomic_elements: 'active',
	e_editor_sidebar: 'active',
	e_editor_atomic_panel: 'active',
} as const;

const ELEMENTS_PANEL_STORAGE_KEY = 'elementor:new-experience:elements-panel';

const DESIGN_SYSTEM = 'Design System';
const COMPONENTS = 'Components';
const ADD_ELEMENT = 'Add Element';

test.describe( 'Sidebar Legacy elements mode @v4-tests', () => {
	let wpAdmin: WpAdminPage;
	let page: Page;
	let context: BrowserContext;
	let designSystem: DesignSystemPage;
	let editor: EditorPage;

	const railButton = ( name: string ): Locator => page
		.getByRole( 'complementary', { name: 'Editor sidebar' } )
		.getByRole( 'button', { name, exact: true } );

	const atomicPanelHeading = (): Locator => designSystem.panel.getByRole( 'heading', { level: 2, name: 'Add', exact: true } );
	const componentsPanelHeading = (): Locator => designSystem.panel.getByRole( 'heading', { level: 2, name: COMPONENTS, exact: true } );
	const atomicSwitcherButton = (): Locator => designSystem.panel.getByRole( 'button', { name: 'Atomic elements panel', exact: true } );
	const legacySwitcherButton = (): Locator => designSystem.panel.getByRole( 'button', { name: 'Legacy elements panel', exact: true } );

	const expectRailEnabled = async ( names: string[] ) => {
		for ( const name of names ) {
			await expect( railButton( name ), `${ name } should be enabled` ).toBeEnabled();
		}
	};

	const expectRailDisabled = async ( names: string[] ) => {
		for ( const name of names ) {
			await expect( railButton( name ), `${ name } should be disabled` ).toBeDisabled();
		}
	};

	test.beforeAll( async ( { browser, apiRequests }, testInfo ) => {
		context = await browser.newContext();
		page = await context.newPage();
		wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		await wpAdmin.setExperiments( SIDEBAR_RAIL_EXPERIMENTS );
		designSystem = new DesignSystemPage( page );
	} );

	test.beforeEach( async () => {
		await page.evaluate( ( key ) => {
			window.localStorage.removeItem( key );
		}, ELEMENTS_PANEL_STORAGE_KEY );
		editor = await wpAdmin.openNewPage();
		await expect( atomicPanelHeading() ).toBeVisible();
	} );

	test.afterAll( async () => {
		await wpAdmin.resetExperiments();
		await context.close();
	} );

	test( 'Legacy elements mode disables Design System and Components in the sidebar rail', async () => {
		await test.step( 'Atomic mode keeps both enabled', async () => {
			await expectRailEnabled( [ DESIGN_SYSTEM, COMPONENTS ] );
		} );

		await test.step( 'Switch to Legacy', async () => {
			await legacySwitcherButton().click();
			await expect( legacySwitcherButton() ).toHaveAttribute( 'aria-pressed', 'true' );
			await expect( atomicPanelHeading() ).toBeVisible();
		} );

		await test.step( 'Design System and Components are disabled, Add Element is enabled', async () => {
			await expectRailDisabled( [ DESIGN_SYSTEM, COMPONENTS ] );
			await expect( railButton( ADD_ELEMENT ) ).toBeEnabled();
		} );

		await test.step( 'The state survives a reload', async () => {
			await page.reload();
			await wpAdmin.waitForPanel();
			await wpAdmin.closeAnnouncementsIfVisible();
			await expect( railButton( ADD_ELEMENT ) ).toBeEnabled();
			await expectRailDisabled( [ DESIGN_SYSTEM, COMPONENTS ] );
		} );

		await test.step( 'Switch back to Atomic and both become enabled without a reload', async () => {
			await atomicSwitcherButton().click();
			await expect( atomicPanelHeading() ).toBeVisible();
			await expectRailEnabled( [ DESIGN_SYSTEM, COMPONENTS ] );
		} );
	} );

	test( 'Design System opened from the Class Manager in Legacy mode can be closed from the sidebar rail', async () => {
		await test.step( 'Switch to Legacy', async () => {
			await legacySwitcherButton().click();
			await expect( legacySwitcherButton() ).toHaveAttribute( 'aria-pressed', 'true' );
			await expectRailDisabled( [ DESIGN_SYSTEM, COMPONENTS ] );
		} );

		await test.step( 'Open Design System from the Class Manager button', async () => {
			const divBlockId = await editor.addElement( { elType: 'e-div-block' }, 'document' );

			await designSystem.openFromClassManagerButton( editor, divBlockId );
		} );

		await test.step( 'The Design System rail item is enabled and pressed', async () => {
			await expect( railButton( DESIGN_SYSTEM ) ).toBeEnabled();
			await expect( railButton( DESIGN_SYSTEM ) ).toHaveAttribute( 'aria-pressed', 'true' );
			await expectRailEnabled( [ 'Finder', 'Help' ] );
		} );

		await test.step( 'Close Design System with the rail toggle', async () => {
			await railButton( DESIGN_SYSTEM ).click();
			await designSystem.dismissUnsavedChangesDialogIfVisible();
			await expect( designSystem.panelHeading ).toBeHidden();
			await expectRailDisabled( [ DESIGN_SYSTEM, COMPONENTS ] );
		} );
	} );

	test( 'Opening Components in Atomic mode keeps the other sidebar rail items enabled', async () => {
		await test.step( 'Open Components from the rail', async () => {
			await railButton( COMPONENTS ).click();
			await expect( componentsPanelHeading() ).toBeVisible();
		} );

		await test.step( 'Add Element, Design System, Finder and Help stay enabled', async () => {
			await expectRailEnabled( [ ADD_ELEMENT, DESIGN_SYSTEM, 'Finder', 'Help', COMPONENTS ] );
		} );

		await test.step( 'Close Components with the rail toggle', async () => {
			await railButton( COMPONENTS ).click();
			await expect( componentsPanelHeading() ).toBeHidden();
			await expect( atomicPanelHeading() ).toBeVisible();
		} );
	} );
} );
