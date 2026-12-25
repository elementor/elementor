import { expect, type BrowserContext, type Locator } from '@playwright/test';
import { parallelTest as test } from '../../../../parallelTest';
import WpAdminPage from '../../../../pages/wp-admin-page';
import EditorPage from '../../../../pages/editor-page';
import { wpCli } from '../../../../assets/wp-cli';
import { buildCompositeWidgetId } from './composite-widget-id';

const WIDGET_ID = buildCompositeWidgetId( 'icon-button' );
const ROOT_TYPE = 'e-flexbox';
const REMOVABLE_PART = 'icon_box';
const LABEL_PART = 'label';

test.describe( 'Composite widget removable parts @atomic-widgets', () => {
	let editor: EditorPage;
	let wpAdmin: WpAdminPage;
	let context: BrowserContext;

	const insertIconButton = async (): Promise<string> => {
		return await editor.page.evaluate( ( { widgetId, rootType } ) => {
			const element = $e.run( 'preview/drop', {
				container: elementor.getPreviewContainer(),
				model: { elType: rootType, custom: { compositeWidgetId: widgetId } },
				options: {},
			} );

			return element.id;
		}, { widgetId: WIDGET_ID, rootType: ROOT_TYPE } );
	};

	const getRoot = ( rootId: string ): Locator => {
		return editor.getPreviewFrame().locator( editor.getWidgetSelector( rootId ) );
	};

	const getChildParts = async ( rootId: string ): Promise<Array<{ id: string; part: string }>> => {
		return await editor.page.evaluate( ( id ) => {
			const container = elementor.getContainer( id );

			return ( container?.children ?? [] ).map( ( child: { id: string; model: { get: ( key: string ) => string } } ) => ( {
				id: child.id,
				part: child.model.get( 'part' ),
			} ) );
		}, rootId );
	};

	const openGeneralTab = async ( rootId: string ): Promise<void> => {
		await editor.selectElement( rootId );
		await editor.waitForPanelToLoad();
		await editor.v4Panel.openTab( 'general' );
	};

	const getHideIconButton = (): Locator => {
		return editor.page.getByRole( 'button', { name: 'Hide icon' } );
	};

	const getShowIconButton = (): Locator => {
		return editor.page.getByRole( 'button', { name: 'Show icon' } );
	};

	const runUndo = async (): Promise<void> => {
		await editor.page.evaluate( () => {
			$e.run( 'document/history/undo' );
		} );
	};

	const runRedo = async (): Promise<void> => {
		await editor.page.evaluate( () => {
			$e.run( 'document/history/redo' );
		} );
	};

	test.beforeEach( async ( { browser, apiRequests }, testInfo ) => {
		await wpCli( 'wp elementor experiments activate e_atomic_elements,e_composite_widgets' );

		context = await browser.newContext();
		const page = await context.newPage();

		wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		editor = await wpAdmin.openNewPage();
	} );

	test.afterEach( async () => {
		await wpAdmin.resetExperiments();
		await context.close();
	} );

	test( 'Hiding a part removes it and showing it again restores the same id and position', async () => {
		// Arrange
		const rootId = await insertIconButton();
		const initialParts = await getChildParts( rootId );
		const originalIconBoxId = initialParts.find( ( { part } ) => part === REMOVABLE_PART )?.id;

		expect( originalIconBoxId ).toBeTruthy();

		await openGeneralTab( rootId );

		// Act: hide
		await getHideIconButton().click();

		// Assert: removed from canvas and model
		await expect( getShowIconButton() ).toBeVisible();
		await expect( getRoot( rootId ).locator( 'svg' ) ).toHaveCount( 0 );
		expect( ( await getChildParts( rootId ) ).map( ( { part } ) => part ) ).toEqual( [ LABEL_PART ] );

		// Act: show again
		await getShowIconButton().click();

		// Assert: same id restored in template order
		await expect( getHideIconButton() ).toBeVisible();
		await expect( getRoot( rootId ).locator( 'svg' ) ).toHaveCount( 1 );

		const restoredParts = await getChildParts( rootId );

		expect( restoredParts.map( ( { part } ) => part ) ).toEqual( [ LABEL_PART, REMOVABLE_PART ] );
		expect( restoredParts[ 1 ].id ).toBe( originalIconBoxId );
	} );

	test( 'Undo and redo restore and re-remove toggled parts as native history steps', async () => {
		// Arrange
		const rootId = await insertIconButton();
		const originalIconBoxId = ( await getChildParts( rootId ) ).find( ( { part } ) => part === REMOVABLE_PART )?.id;

		await openGeneralTab( rootId );

		// Act: hide, then undo, then redo
		await getHideIconButton().click();
		await expect( getRoot( rootId ).locator( 'svg' ) ).toHaveCount( 0 );

		await runUndo();

		// Assert: undo restores the original element
		await expect( getHideIconButton() ).toBeVisible();
		await expect( getRoot( rootId ).locator( 'svg' ) ).toHaveCount( 1 );
		expect( ( await getChildParts( rootId ) ).find( ( { part } ) => part === REMOVABLE_PART )?.id ).toBe( originalIconBoxId );

		// Act: redo removes it again
		await runRedo();

		// Assert
		await expect( getShowIconButton() ).toBeVisible();
		await expect( getRoot( rootId ).locator( 'svg' ) ).toHaveCount( 0 );
	} );

	test( 'A hidden part survives moving the widget, deleting and undoing it, and reloading the tab', async () => {
		// Arrange
		const rootId = await insertIconButton();
		const originalIconBoxId = ( await getChildParts( rootId ) ).find( ( { part } ) => part === REMOVABLE_PART )?.id;

		await openGeneralTab( rootId );
		await getHideIconButton().click();
		await expect( getRoot( rootId ).locator( 'svg' ) ).toHaveCount( 0 );

		// Act: move widget into a new flexbox container
		await editor.page.evaluate( ( { id, containerType } ) => {
			const wrapper = $e.run( 'document/elements/create', {
				container: elementor.getPreviewContainer(),
				model: { elType: containerType },
				options: {},
			} );

			$e.run( 'document/elements/move', {
				container: elementor.getContainer( id ),
				target: wrapper,
				options: {},
			} );
		}, { id: rootId, containerType: ROOT_TYPE } );

		// Act: delete widget and undo
		await editor.page.evaluate( ( id ) => {
			$e.run( 'document/elements/delete', {
				container: elementor.getContainer( id ),
			} );
		}, rootId );
		await runUndo();

		// Act: save and reload in the same tab
		await editor.publishPage();
		await editor.page.reload();
		await wpAdmin.waitForPanel();

		await openGeneralTab( rootId );

		await getShowIconButton().click();

		// Assert: stashed part restored with its original id
		await expect( getHideIconButton() ).toBeVisible();
		await expect( getRoot( rootId ).locator( 'svg' ) ).toHaveCount( 1 );
		expect( ( await getChildParts( rootId ) ).find( ( { part } ) => part === REMOVABLE_PART )?.id ).toBe( originalIconBoxId );
	} );

	test( 'The part button works from the keyboard', async () => {
		// Arrange
		const rootId = await insertIconButton();

		await openGeneralTab( rootId );
		await getHideIconButton().focus();

		// Act
		await editor.page.keyboard.press( 'Enter' );

		// Assert
		await expect( getRoot( rootId ).locator( 'svg' ) ).toHaveCount( 0 );
		await expect( getShowIconButton() ).toBeFocused();

		// Act
		await editor.page.keyboard.press( 'Space' );

		// Assert
		await expect( getRoot( rootId ).locator( 'svg' ) ).toHaveCount( 1 );
		await expect( getHideIconButton() ).toBeVisible();
	} );
} );
