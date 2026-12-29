import { expect, type BrowserContext, type Page } from '@playwright/test';
import { parallelTest as test } from '../../../../parallelTest';
import WpAdminPage from '../../../../pages/wp-admin-page';
import EditorPage from '../../../../pages/editor-page';
import { wpCli } from '../../../../assets/wp-cli';
import { buildCompositeWidgetId } from './composite-widget-id';

const CONTENT_GROUP_ID = 'basic';
const INTERACTIVE_GROUP_ID = 'interactive';

const BUILT_IN_WIDGETS = [
	{ id: buildCompositeWidgetId( 'icon-button' ), title: 'Icon button', groupId: CONTENT_GROUP_ID },
	{ id: buildCompositeWidgetId( 'card' ), title: 'Card', groupId: CONTENT_GROUP_ID },
	{ id: buildCompositeWidgetId( 'rotating-headline' ), title: 'Rotating headline', groupId: INTERACTIVE_GROUP_ID },
	{ id: buildCompositeWidgetId( 'animated-stat' ), title: 'Animated stat', groupId: CONTENT_GROUP_ID },
];

const WRAPPER_TYPE = 'e-flexbox';
const LEGACY_ATOMIC_ELEMENTS_CATEGORY = '#elementor-panel-category-v4-elements';

test.describe( 'Built-in composite widget tiles @atomic-widgets', () => {
	let wpAdmin: WpAdminPage;
	let page: Page;
	let context: BrowserContext;

	const openEditor = async ( isAtomicPanelActive: boolean ): Promise<EditorPage> => {
		await wpCli( 'wp elementor experiments activate e_atomic_elements,e_composite_widgets' );
		await wpCli( `wp elementor experiments ${ isAtomicPanelActive ? 'activate' : 'deactivate' } e_editor_experience` );

		return await wpAdmin.openNewPage();
	};

	test.beforeEach( async ( { browser, apiRequests }, testInfo ) => {
		context = await browser.newContext();
		page = await context.newPage();
		wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
	} );

	test.afterEach( async () => {
		await wpAdmin.resetExperiments();
		await context.close();
	} );

	test( 'Atomic panel lists the built-in widgets in their groups and inserts them on click', async () => {
		// Arrange
		const editor = await openEditor( true );
		const tile = ( widgetId: string, groupId: string ) =>
			page.locator( `[data-nav-item="tile"][data-group-id="${ groupId }"][data-widget-type="${ widgetId }"]` );

		// Assert
		for ( const { id, title, groupId } of BUILT_IN_WIDGETS ) {
			await expect( tile( id, groupId ) ).toBeVisible();
			await expect( tile( id, groupId ) ).toContainText( title );
		}

		// Act
		await tile( BUILT_IN_WIDGETS[ 0 ].id, BUILT_IN_WIDGETS[ 0 ].groupId ).click();

		// Assert
		await expect( editor.getPreviewFrame().locator( 'button', { hasText: 'Get started' } ) ).toBeVisible();

		const topLevelElements = await page.evaluate( () => elementor.getPreviewContainer().children.map( ( container ) => ( {
			type: container.model.get( 'elType' ),
			widgetIds: container.children.map( ( child ) => child.model.get( 'widget' )?.id ),
		} ) ) );
		expect( topLevelElements ).toEqual( [ { type: WRAPPER_TYPE, widgetIds: [ BUILT_IN_WIDGETS[ 0 ].id ] } ] );
	} );

	test( 'Legacy panel lists the built-in widgets under Atomic Elements', async () => {
		// Arrange
		const editor = await openEditor( false );

		// Act
		await editor.openElementsPanel();

		// Assert
		const category = page.locator( LEGACY_ATOMIC_ELEMENTS_CATEGORY );

		for ( const { title } of BUILT_IN_WIDGETS ) {
			await expect( category.locator( '.elementor-element', { hasText: title } ) ).toBeVisible();
		}
	} );
} );
