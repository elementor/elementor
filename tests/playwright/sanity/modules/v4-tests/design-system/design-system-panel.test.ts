import { type BrowserContext, expect, type Page } from '@playwright/test';
import { parallelTest as test } from '../../../../parallelTest';
import WpAdminPage from '../../../../pages/wp-admin-page';
import EditorPage from '../../../../pages/editor-page';
import DesignSystemPage from './design-system-page';
import { cleanupDesignSystemData, createTestClass, DESIGN_SYSTEM_SIDEBAR_EXPERIMENTS, initDesignSystemTest } from './utils';
import { deleteClassFromClassManager } from '../global-classes/utils';
import { timeouts } from '../../../../config/timeouts';

test.describe( 'Design System Panel @v4-tests', () => {
	let wpAdmin: WpAdminPage;
	let editor: EditorPage;
	let page: Page;
	let context: BrowserContext;
	let designSystem: DesignSystemPage;

	test.beforeAll( async ( { browser, apiRequests }, testInfo ) => {
		context = await browser.newContext();
		page = await context.newPage();
		wpAdmin = await initDesignSystemTest( page, testInfo, apiRequests );
		designSystem = new DesignSystemPage( page );
	} );

	test.beforeEach( async ( { apiRequests } ) => {
		editor = await wpAdmin.openNewPage();
		await cleanupDesignSystemData( apiRequests, page );
	} );

	test.afterAll( async ( { apiRequests } ) => {
		await cleanupDesignSystemData( apiRequests, page );
		await wpAdmin.resetExperiments();
		await context.close();
	} );

	test( 'Design System button in toolbar opens the panel', async () => {
		await test.step( 'Click the Design System toolbar button', async () => {
			await designSystem.openFromToolbar();
		} );

		await test.step( 'Panel is visible with the correct heading', async () => {
			await expect( designSystem.panelHeading ).toBeVisible();
			await expect( designSystem.panelHeading ).toHaveText( 'Design system' );
		} );

		await test.step( 'Home navigation cards are rendered', async () => {
			await expect( designSystem.homeList ).toBeVisible();
			await expect( designSystem.variablesHomeItem ).toBeVisible();
			await expect( designSystem.classesHomeItem ).toBeVisible();
			await expect( designSystem.defaultStylesHomeItem ).toBeVisible();
		} );
	} );

	test( 'Close button dismisses the Design System panel', async () => {
		await test.step( 'Open the panel', async () => {
			await designSystem.openFromToolbar();
			await expect( designSystem.panelHeading ).toBeVisible();
		} );

		await test.step( 'Click Close and verify the panel disappears', async () => {
			await designSystem.closePanel();
			await expect( designSystem.panelHeading ).toBeHidden();
		} );
	} );

	test( 'Toolbar opens home hub instead of a specific section', async () => {
		await test.step( 'Open panel from top bar', async () => {
			await page.evaluate( () => {
				window.localStorage.removeItem( 'elementor_editor_design_system_active_tab' );
			} );

			await designSystem.openFromToolbar();
		} );

		await test.step( 'Home list is shown and section content is hidden', async () => {
			await expect( designSystem.homeList ).toBeVisible();
			await expect( designSystem.defaultsTagSelector ).toBeHidden();
		} );
	} );

	test( 'Choosing Classes from home shows Class Manager content', async () => {
		await test.step( 'Open panel on home', async () => {
			await page.evaluate( () => {
				window.localStorage.removeItem( 'elementor_editor_design_system_active_tab' );
			} );
			await designSystem.openFromToolbar();
			await expect( designSystem.homeList ).toBeVisible();
		} );

		await test.step( 'Open Classes from home', async () => {
			await designSystem.switchToClassesFromHome();
		} );

		await test.step( 'Class Manager content (Save changes button) is visible', async () => {
			await expect( designSystem.classesSaveButton ).toBeVisible();
		} );

		await test.step( 'Default styles content is not displayed', async () => {
			await expect( designSystem.defaultsTagSelector ).toBeHidden();
		} );
	} );

	test( 'Choosing Variables from home shows Variables manager', async () => {
		await test.step( 'Open panel and drill into Variables', async () => {
			await designSystem.openFromToolbar();
			await designSystem.switchToVariablesFromHome();
		} );

		await test.step( 'Variables empty state is visible', async () => {
			await expect( designSystem.variablesEmptyState ).toBeVisible();
		} );
	} );

	test( 'Reopen from toolbar lands on home even after visiting Classes', async () => {
		await test.step( 'Open panel, open Classes, then close', async () => {
			await page.evaluate( () => {
				window.localStorage.removeItem( 'elementor_editor_design_system_active_tab' );
			} );

			await designSystem.openFromToolbar();
			await designSystem.switchToClassesFromHome();
			await designSystem.closePanel();
			await expect( designSystem.panelHeading ).toBeHidden();
		} );

		await test.step( 'Reopen from toolbar shows home, not Classes', async () => {
			await designSystem.openFromToolbar();
			await expect( designSystem.homeList ).toBeVisible();
			await expect( designSystem.classesSaveButton ).toBeHidden();
		} );
	} );

	test( 'Class Manager button in style panel opens Design System on Classes', async () => {
		let divBlockId: string;

		await test.step( 'Add a div block element to the canvas', async () => {
			divBlockId = await editor.addElement( { elType: 'e-div-block' }, 'document' );
		} );

		await test.step( 'Click Class Manager button in v4 style panel', async () => {
			await designSystem.openFromClassManagerButton( editor, divBlockId );
		} );

		await test.step( 'Class Manager content is visible', async () => {
			await expect( designSystem.classesSaveButton ).toBeVisible();
		} );
	} );

	test( 'Toolbar button toggles panel closed when home is already showing', async () => {
		await test.step( 'Open panel on home', async () => {
			await page.evaluate( () => {
				window.localStorage.removeItem( 'elementor_editor_design_system_active_tab' );
			} );
			await designSystem.openFromToolbar();
			await expect( designSystem.panelHeading ).toBeVisible();
		} );

		await test.step( 'Clicking toolbar button again closes the panel', async () => {
			await designSystem.toolbarButton.click();
			await expect( designSystem.panelHeading ).toBeHidden();
		} );
	} );

	test( 'Variables section shows create menu when Add variable button is clicked', async () => {
		await test.step( 'Open panel and open Variables from home', async () => {
			await page.evaluate( () => {
				window.localStorage.removeItem( 'elementor_editor_design_system_active_tab' );
			} );
			await designSystem.openFromToolbar();
			await designSystem.switchToVariablesFromHome();
		} );

		await test.step( 'Click "Add variable" button', async () => {
			await designSystem.addVariableButton.click();
		} );

		await test.step( 'Create menu is visible', async () => {
			await expect(
				page.getByTestId( 'variable-manager-create-menu' ),
			).toBeVisible();
		} );
	} );

	test( 'Design System panel screenshot — Variables section', async () => {
		await test.step( 'Open panel and open Variables from home', async () => {
			await page.evaluate( () => {
				window.localStorage.removeItem( 'elementor_editor_design_system_active_tab' );
			} );
			await designSystem.openFromToolbar();
			await designSystem.switchToVariablesFromHome();
		} );

		await expect( page.locator( '#elementor-panel' ) ).toHaveScreenshot(
			'design-system-variables-tab.png',
		);
	} );

	test( 'Design System panel screenshot — Classes section', async () => {
		await test.step( 'Open panel and open Classes from home', async () => {
			await page.evaluate( () => {
				window.localStorage.removeItem( 'elementor_editor_design_system_active_tab' );
			} );
			await designSystem.openFromToolbar();
			await designSystem.switchToClassesFromHome();
		} );

		await expect( page.locator( '#elementor-panel' ) ).toHaveScreenshot(
			'design-system-classes-tab.png',
		);
	} );
} );

test.describe( 'Design System Panel - editor sidebar with atomic elements panel @v4-tests', () => {
	let wpAdmin: WpAdminPage;
	let editor: EditorPage;
	let page: Page;
	let context: BrowserContext;
	let designSystem: DesignSystemPage;

	const isV1RouteActive = ( route: string ) => page.evaluate(
		( r ) => ( window as unknown as { $e: { routes: { isPartOf: ( name: string ) => boolean } } } ).$e.routes.isPartOf( r ),
		route,
	);

	test.beforeAll( async ( { browser, apiRequests }, testInfo ) => {
		context = await browser.newContext();
		page = await context.newPage();
		wpAdmin = await initDesignSystemTest( page, testInfo, apiRequests, DESIGN_SYSTEM_SIDEBAR_EXPERIMENTS );
		designSystem = new DesignSystemPage( page );
	} );

	test.beforeEach( async ( { apiRequests } ) => {
		await page.evaluate( () => {
			window.localStorage.removeItem( 'elementor:new-experience:elements-panel' );
			window.localStorage.removeItem( 'elementor_editor_design_system_active_tab' );
		} );
		editor = await wpAdmin.openNewPage();
		await cleanupDesignSystemData( apiRequests, page );
		await expect( designSystem.atomicElementsPanelHeading ).toBeVisible();
	} );

	test.afterAll( async ( { apiRequests } ) => {
		await cleanupDesignSystemData( apiRequests, page );
		await wpAdmin.resetExperiments();
		await context.close();
	} );

	test( 'First click on Design System in the sidebar rail opens the panel', async () => {
		await test.step( 'Click Design System once', async () => {
			await designSystem.getSidebarRailButton( 'Design System' ).click();
		} );

		await test.step( 'Design System panel replaces the atomic elements panel', async () => {
			await expect( designSystem.panelHeading ).toBeVisible();
			await expect( designSystem.atomicElementsPanelHeading ).toBeHidden();
		} );
	} );

	test( 'Design System panel stays interactive and closing it brings back the atomic elements panel', async () => {
		await test.step( 'Open Design System from the rail', async () => {
			await designSystem.getSidebarRailButton( 'Design System' ).click();
			await expect( designSystem.panelHeading ).toBeVisible();
		} );

		await test.step( 'Drill into sections and back to home', async () => {
			await expect( designSystem.homeList ).toBeVisible();
			await designSystem.switchToClassesFromHome();
			await designSystem.panel.getByRole( 'button', { name: 'Back' } ).click();
			await expect( designSystem.homeList ).toBeVisible();
			await designSystem.switchToVariablesFromHome();
		} );

		await test.step( 'Close the panel from the rail', async () => {
			await designSystem.closeFromSidebarRail();
		} );

		await test.step( 'Atomic elements panel is back', async () => {
			await expect( designSystem.atomicElementsPanelHeading ).toBeVisible();
			await expect( designSystem.getSidebarRailButton( 'Add Element' ) ).toBeEnabled();
		} );
	} );

	test( 'Other sidebar rail entries still open their panels', async () => {
		const backToAddPanel = async () => {
			await designSystem.getSidebarRailButton( 'Add Element' ).click();
			await expect( designSystem.atomicElementsPanelHeading ).toBeVisible();
		};

		await test.step( 'Components', async () => {
			await designSystem.getSidebarRailButton( 'Components' ).click();
			await expect( designSystem.panel.getByRole( 'heading', { level: 2, name: 'Components', exact: true } ) ).toBeVisible();
			await backToAddPanel();
		} );

		await test.step( 'Page Settings', async () => {
			await designSystem.getSidebarRailButton( 'Page Settings' ).click();
			await expect.poll( () => isV1RouteActive( 'panel/page-settings' ) ).toBe( true );
			await backToAddPanel();
		} );

		await test.step( 'History', async () => {
			await designSystem.getSidebarRailButton( 'History' ).click();
			await expect.poll( () => isV1RouteActive( 'panel/history' ) ).toBe( true );
			await backToAddPanel();
		} );

		await test.step( 'Design System from Page Settings', async () => {
			await designSystem.getSidebarRailButton( 'Page Settings' ).click();
			await expect.poll( () => isV1RouteActive( 'panel/page-settings' ) ).toBe( true );
			await designSystem.getSidebarRailButton( 'Design System' ).click();
			await expect( designSystem.panelHeading ).toBeVisible();
		} );
	} );

	test( 'Closing Design System restores the selected element', async () => {
		let divBlockId: string;

		await test.step( 'Add and select a div block', async () => {
			divBlockId = await editor.addElement( { elType: 'e-div-block' }, 'document' );
			await editor.selectElement( divBlockId );
		} );

		await test.step( 'Open Design System from the rail', async () => {
			await designSystem.getSidebarRailButton( 'Design System' ).click();
			await designSystem.dismissUnsavedChangesDialogIfVisible();
			await expect( designSystem.panelHeading ).toBeVisible();
		} );

		await test.step( 'Close the panel from the rail and check the selection', async () => {
			await designSystem.closeFromSidebarRail();
			await expect(
				editor.getPreviewFrame().locator( `.elementor-element-${ divBlockId }.elementor-element-editable` ),
			).toBeVisible();
		} );

		await test.step( 'The element settings are back and the Widgets panel is not', async () => {
			// The editable class alone also passes without a re-select, so check the editing panel itself.
			await expect( page.locator( '[id^="tabpanel-"][id$="-settings"]' ) ).toBeVisible();
			await expect( designSystem.atomicElementsPanelHeading ).toBeHidden();
		} );
	} );

	test( 'Closing Design System opened from the Class Manager restores the element settings', async () => {
		await test.step( 'Open Design System from the Class Manager button of a selected element', async () => {
			const divBlockId = await editor.addElement( { elType: 'e-div-block' }, 'document' );
			await designSystem.openFromClassManagerButton( editor, divBlockId );
		} );

		await test.step( 'Close the panel from the rail', async () => {
			await designSystem.closeFromSidebarRail();
		} );

		await test.step( 'The element editing panel is back and the Widgets panel is not', async () => {
			await expect( page.locator( '[id^="tab-"][id$="-settings"]' ) ).toBeVisible();
			await expect( designSystem.atomicElementsPanelHeading ).toBeHidden();
		} );
	} );

	test( 'No Close button in the Design System panel header in the sidebar layout', async () => {
		await test.step( 'Open Design System', async () => {
			await designSystem.getSidebarRailButton( 'Design System' ).click();
			await expect( designSystem.panelHeading ).toBeVisible();
		} );

		await test.step( 'The header has no Close button', async () => {
			await expect( designSystem.closeButton ).toBeHidden();
		} );
	} );

	test( 'Rail items stay actionable while Design System is open', async () => {
		await test.step( 'Open Design System on Variables', async () => {
			await designSystem.getSidebarRailButton( 'Design System' ).click();
			await designSystem.switchToVariablesFromHome();
		} );

		await test.step( 'Add Element, Components, Page Settings and History are enabled', async () => {
			for ( const name of [ 'Add Element', 'Components', 'Page Settings', 'History' ] ) {
				await expect( designSystem.getSidebarRailButton( name ) ).toBeEnabled();
			}
		} );

		await test.step( 'Add Element shows the Widgets panel without closing Design System first', async () => {
			await designSystem.getSidebarRailButton( 'Add Element' ).click();
			await expect( designSystem.atomicElementsPanelHeading ).toBeVisible();
			await expect( designSystem.panelHeading ).toBeHidden();
		} );

		await test.step( 'Edit mode is back to edit', async () => {
			await expect.poll( () => page.evaluate( () =>
				( window as unknown as { elementor: { channels: { dataEditMode: { request: ( key: string ) => string } } } } )
					.elementor.channels.dataEditMode.request( 'activeMode' ) ) ).toBe( 'edit' );
		} );
	} );

	test( 'Components opens from Design System through the rail', async () => {
		await test.step( 'Open Design System, then click Components', async () => {
			await designSystem.getSidebarRailButton( 'Design System' ).click();
			await expect( designSystem.panelHeading ).toBeVisible();
			await designSystem.getSidebarRailButton( 'Components' ).click();
		} );

		await test.step( 'Components panel replaces Design System', async () => {
			await expect( designSystem.panel.getByRole( 'heading', { level: 2, name: 'Components', exact: true } ) ).toBeVisible();
			await expect( designSystem.panelHeading ).toBeHidden();
		} );
	} );

	test( 'Widgets to Design System and back lands on Widgets, not on the element settings', async () => {
		const elementSettingsTabPanel = page.locator( '[id^="tabpanel-"][id$="-settings"]' );

		await test.step( 'Select an element, then go to Widgets with the rail', async () => {
			const divBlockId = await editor.addElement( { elType: 'e-div-block' }, 'document' );
			await editor.selectElement( divBlockId );
			await expect( elementSettingsTabPanel ).toBeVisible();
			await designSystem.getSidebarRailButton( 'Add Element' ).click();
			await expect( designSystem.atomicElementsPanelHeading ).toBeVisible();
		} );

		await test.step( 'Open and close Design System from the rail', async () => {
			await designSystem.getSidebarRailButton( 'Design System' ).click();
			await designSystem.dismissUnsavedChangesDialogIfVisible();
			await expect( designSystem.panelHeading ).toBeVisible();
			await designSystem.closeFromSidebarRail();
		} );

		await test.step( 'Widgets panel is back, element settings are not', async () => {
			await expect( designSystem.atomicElementsPanelHeading ).toBeVisible();
			await expect( elementSettingsTabPanel ).toBeHidden();
		} );
	} );

	test( 'The My Widgets tab is restored after Design System closes', async () => {
		const myWidgetsTab = designSystem.panel.getByRole( 'tab', { name: 'My Widgets' } );

		await test.step( 'Switch to My Widgets, open and close Design System', async () => {
			await myWidgetsTab.click();
			await expect( myWidgetsTab ).toHaveAttribute( 'aria-selected', 'true' );
			await designSystem.getSidebarRailButton( 'Design System' ).click();
			await expect( designSystem.panelHeading ).toBeVisible();
			await designSystem.closeFromSidebarRail();
		} );

		await test.step( 'My Widgets is selected', async () => {
			await expect( myWidgetsTab ).toHaveAttribute( 'aria-selected', 'true' );
		} );
	} );

	test( 'Unsaved Design System changes ask before navigating away', async () => {
		await test.step( 'Make Variables dirty', async () => {
			await designSystem.getSidebarRailButton( 'Design System' ).click();
			await designSystem.switchToVariablesFromHome();
			await designSystem.addVariableButton.click();
			await page.getByTestId( 'variable-manager-create-menu' ).getByRole( 'menuitem', { name: 'Color' } ).click();
		} );

		await test.step( 'Clicking Add Element opens the dialog and does not navigate', async () => {
			await designSystem.getSidebarRailButton( 'Add Element' ).click();
			await expect( designSystem.unsavedChangesDialog ).toBeVisible();
			await expect( designSystem.atomicElementsPanelHeading ).toBeHidden();
		} );

		await test.step( 'Dismissing the dialog with its X keeps Design System open', async () => {
			// The dialog title X is an icon button without an accessible name; it is the first button in the dialog.
			await designSystem.unsavedChangesDialog.getByRole( 'button' ).first().click();
			await expect( designSystem.unsavedChangesDialog ).toBeHidden();
			await expect( designSystem.panelHeading ).toBeVisible();
			await expect( designSystem.atomicElementsPanelHeading ).toBeHidden();
		} );

		await test.step( 'Discard continues to the destination', async () => {
			await designSystem.getSidebarRailButton( 'Add Element' ).click();
			await designSystem.unsavedChangesDialog.getByRole( 'button', { name: 'Discard', exact: true } ).click();
			await expect( designSystem.atomicElementsPanelHeading ).toBeVisible();
			await expect( designSystem.panelHeading ).toBeHidden();
		} );
	} );

	test( 'The chosen rail destination opens after saved Design System changes reload the document', async ( { apiRequests } ) => {
		const className = 'rail-destination-class';

		await test.step( 'Seed a class and reload the editor so it is loaded', async () => {
			await createTestClass( apiRequests, page.context().request, { id: 'e-gc-rail-destination', label: className } );
			editor = await wpAdmin.openNewPage();
			await expect( designSystem.atomicElementsPanelHeading ).toBeVisible();
		} );

		await test.step( 'Delete the class in Classes and save', async () => {
			await designSystem.getSidebarRailButton( 'Design System' ).click();
			await designSystem.switchToClassesFromHome();
			await deleteClassFromClassManager( page, className );

			const [ response ] = await Promise.all( [
				page.waitForResponse(
					( res ) => res.url().includes( 'global-classes' ) && 'PUT' === res.request().method(),
					{ timeout: timeouts.longAction },
				),
				designSystem.classesSaveButton.click(),
			] );
			expect( response.ok() ).toBe( true );
		} );

		await test.step( 'Click Page Settings in the rail', async () => {
			await designSystem.getSidebarRailButton( 'Page Settings' ).click();
		} );

		await test.step( 'Page Settings is open and the Add panel is not', async () => {
			await expect.poll( () => isV1RouteActive( 'panel/page-settings' ) ).toBe( true );
			await expect( designSystem.atomicElementsPanelHeading ).toBeHidden();
			await expect( designSystem.panelHeading ).toBeHidden();
		} );
	} );

	test( 'A clean close does not reload the document', async () => {
		await test.step( 'Count document switches', async () => {
			await page.evaluate( () => {
				const w = window as unknown as {
					__switchCalls: number;
					$e: { run: ( command: string, ...rest: unknown[] ) => unknown };
				};
				w.__switchCalls = 0;
				const original = w.$e.run.bind( w.$e );
				w.$e.run = ( command, ...rest ) => {
					if ( 'editor/documents/switch' === command ) {
						w.__switchCalls++;
					}
					return original( command, ...rest );
				};
			} );
		} );

		await test.step( 'Open and close Design System without changes', async () => {
			await designSystem.getSidebarRailButton( 'Design System' ).click();
			await expect( designSystem.panelHeading ).toBeVisible();
			await designSystem.closeFromSidebarRail();
		} );

		await test.step( 'No document switch happened', async () => {
			expect( await page.evaluate( () => ( window as unknown as { __switchCalls: number } ).__switchCalls ) ).toBe( 0 );
		} );
	} );
} );
