import { BrowserContext, expect, Page, test } from '@playwright/test';
import WpAdminPage from '../../../../pages/wp-admin-page';
import EditorPage from '../../../../pages/editor-page';
import EditorSelectors from '../../../../selectors/editor-selectors';
import { timeouts } from '../../../../config/timeouts';
import { DriverFactory } from '../../../../drivers/driver-factory';

import { exitComponentEditMode, openCreateComponentFromContextMenu } from './utils/navigation';
import { createOverridableProp, createContentForComponent, uniqueName, createComponent } from './utils/creation';
import { getNavigationItem } from './utils/selection';
import { verifyPropsAreNotOverridable, verifyPropsAreOverridable } from './utils/verification';

const V4_HEADING_WRAPPER = '[data-widget_type="e-heading.default"]';

test.describe( 'Overridable Props Undo/Redo @v4-tests', () => {
	let wpAdmin: WpAdminPage;
	let editor: EditorPage;
	let context: BrowserContext;
	let page: Page;

	const propLabel = 'Heading Text';

	test.beforeAll( async ( { browser } ) => {
		await DriverFactory.setExperiments( browser, {
			e_atomic_elements: 'active',
		} );

		context = await browser.newContext();
		page = await context.newPage();
		wpAdmin = new WpAdminPage( page );
	} );

	test.afterAll( async ( { browser } ) => {
		await DriverFactory.resetExperiments( browser );
		await context?.close();
	} );

	test.beforeEach( async () => {
		await wpAdmin.openNewPage();
		editor = new EditorPage( page );
	} );

	test.describe( 'should handle undo/redo of exposing a prop: update both element settings and component overridable props', () => {
		test( 'undo/redo of exposing a prop', async () => {
			const componentName = uniqueName( 'Undo Expose' );

			await test.step( 'Create a component with heading', async () => {
				const { locator: flexbox } = await createContentForComponent( editor );

				await openCreateComponentFromContextMenu( flexbox, page );
				await createComponent( page, editor, componentName );
			} );

			await test.step( 'Select heading and expose its text prop', async () => {
				const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
				await heading.click();

				await editor.v4Panel.selectPanelTab( 'general' );

				await createOverridableProp( page, propLabel );
			} );

			await test.step( 'Verify prop is overridable', async () => {
				await verifyPropsAreOverridable( {
					page,
					expectedPropsCount: 1,
					props: [ { originalPropLabel: 'Title', overridablePropLabel: propLabel } ],
				} );
			} );

			await test.step( 'Undo make-overridable', async () => {
				await editor.undo();
			} );

			await test.step( 'Verify prop is no longer overridable after undo', async () => {
				await verifyPropsAreNotOverridable( {
					page,
					expectedPropsCount: 0,
					props: [ { originalPropLabel: 'Title', overridablePropLabel: propLabel } ],
				} );
			} );

			await test.step( 'Redo make-overridable', async () => {
				await editor.redo();
			} );

			await test.step( 'Verify prop is overridable again after redo', async () => {
				await verifyPropsAreOverridable( {
					page,
					expectedPropsCount: 1,
					props: [ { originalPropLabel: 'Title', overridablePropLabel: propLabel } ],
				} );
			} );
		} );

		test( 'undo/redo of exposing further a nested component prop', async () => {
			const innerComponentName = uniqueName( 'Inner Undo' );
			const outerComponentName = uniqueName( 'Outer Undo' );

			const innerPropLabel = 'Heading Text Inner';
			const outerPropLabel = 'Heading Text Outer';

			let innerComponentInstanceId: string;

			await test.step( 'Create inner component with heading', async () => {
				const { locator: flexbox } = await createContentForComponent( editor );

				await openCreateComponentFromContextMenu( flexbox, page );
				innerComponentInstanceId = await createComponent( page, editor, innerComponentName );
			} );

			await test.step( 'Expose heading text prop on inner component', async () => {
				const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
				await heading.click();

				await editor.v4Panel.selectPanelTab( 'general' );

				await createOverridableProp( page, innerPropLabel );

				await exitComponentEditMode( editor );
			} );

			await test.step( 'Create outer component wrapping inner instance', async () => {
				const { id: outerFlexboxId } = await editor.getElementParent( innerComponentInstanceId );

				const navigatorItem = await getNavigationItem( page, outerFlexboxId );
				await openCreateComponentFromContextMenu( navigatorItem, page );
				await createComponent( page, editor, outerComponentName );

				const backButton = page.locator( EditorSelectors.components.exitEditModeButton );
				await expect( backButton ).toBeVisible( { timeout: timeouts.longAction } );
			} );

			await test.step( 'Expose inner component prop on outer component', async () => {
				const navigatorWrapper = page.locator( EditorSelectors.navigator.wrapper );
				const innerComponentNavItem = navigatorWrapper.locator( '.elementor-navigator__item' ).filter( { hasText: innerComponentName } );
				await innerComponentNavItem.click();

				await createOverridableProp( page, outerPropLabel );
			} );

			await test.step( 'Verify nested prop is exposed', async () => {
				await verifyPropsAreOverridable( {
					page,
					expectedPropsCount: 1,
					props: [ { originalPropLabel: innerPropLabel, overridablePropLabel: outerPropLabel } ],
				} );
			} );

			await test.step( 'Undo expose-nested-prop', async () => {
				await editor.undo();
			} );

			await test.step( 'Verify nested prop is no longer exposed after undo', async () => {
				await verifyPropsAreNotOverridable( {
					page,
					expectedPropsCount: 0,
					props: [ { originalPropLabel: innerPropLabel, overridablePropLabel: outerPropLabel } ],
				} );
			} );

			await test.step( 'Redo expose-nested-prop', async () => {
				await editor.redo();
			} );

			await test.step( 'Verify nested prop is exposed again after redo', async () => {
				await verifyPropsAreOverridable( {
					page,
					expectedPropsCount: 1,
					props: [ { originalPropLabel: innerPropLabel, overridablePropLabel: outerPropLabel } ],
				} );
			} );
		} );
	} );

	test.describe( 'should handle undo/redo for overridable prop cleanup after deleting an element: restore overridable props when undoing the delete, and delete them again when redoing the delete', () => {
		test( 'undo/redo of deleting component inner element', async () => {
			const componentName = uniqueName( 'Delete Undo' );
			let headingId: string;
			let componentRootElement: string;

			await test.step( 'Create a component with heading', async () => {
				const result = await createContentForComponent( editor );
				const flexbox = result.locator;
				headingId = result.headingId;
				componentRootElement = result.id;

				await openCreateComponentFromContextMenu( flexbox, page );
				await createComponent( page, editor, componentName );
			} );

			await test.step( 'Expose heading text prop', async () => {
				const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
				await heading.click();

				await editor.v4Panel.selectPanelTab( 'general' );

				await createOverridableProp( page, propLabel );
			} );

			await test.step( 'Verify prop is overridable', async () => {
				await verifyPropsAreOverridable( {
					page,
					expectedPropsCount: 1,
					props: [ { originalPropLabel: 'Title', overridablePropLabel: propLabel } ],
				} );
			} );

			await test.step( 'Delete the heading element', async () => {
				await editor.removeElement( headingId );
			} );

			await test.step( 'Verify heading is gone from canvas', async () => {
				const headingWrapper = editor.getFrame().locator( V4_HEADING_WRAPPER );
				await expect( headingWrapper ).toBeHidden( { timeout: timeouts.longAction } );
			} );

			await test.step( 'Verify prop is no longer overridable after delete', async () => {
				const navigatorItem = await getNavigationItem( page, componentRootElement );
				await navigatorItem.click();

				await verifyPropsAreNotOverridable( {
					page,
					expectedPropsCount: 0,
					props: [ { originalPropLabel: 'Title', overridablePropLabel: propLabel } ],
					checkPropertiesPanelOnly: true,
				} );
			} );

			await test.step( 'Undo delete', async () => {
				await editor.undo();
			} );

			await test.step( 'Verify heading is restored on canvas', async () => {
				const headingWrapper = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
				await expect( headingWrapper ).toBeVisible( { timeout: timeouts.longAction } );
			} );

			await test.step( 'Verify overridable prop is restored', async () => {
				const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
				await heading.click();

				await editor.v4Panel.selectPanelTab( 'general' );

				await verifyPropsAreOverridable( {
					page,
					expectedPropsCount: 1,
					props: [ { originalPropLabel: 'Title', overridablePropLabel: propLabel } ],
				} );
			} );

			await test.step( 'Redo delete', async () => {
				await editor.redo();
			} );

			await test.step( 'Verify heading and prop are both gone again', async () => {
				await test.step( 'Verify heading is gone from canvas', async () => {
					const headingWrapper = editor.getFrame().locator( V4_HEADING_WRAPPER );
					await expect( headingWrapper ).toBeHidden( { timeout: timeouts.longAction } );
				} );

				await test.step( 'Verify prop is no longer overridable after redo delete', async () => {
					const navigatorItem = await getNavigationItem( page, componentRootElement );
					await navigatorItem.click();

					await verifyPropsAreNotOverridable( {
						page,
						expectedPropsCount: 0,
						props: [ { originalPropLabel: 'Title', overridablePropLabel: propLabel } ],
						checkPropertiesPanelOnly: true,
					} );
				} );
			} );
		} );

		test( 'undo/redo of deleting nested component instance', async () => {
			const innerComponentName = uniqueName( 'Inner Del' );
			const outerComponentName = uniqueName( 'Outer Del' );

			let innerInstanceId: string;
			let outerComponentRootElement: string;

			await test.step( 'Create inner component with heading', async () => {
				const { locator: flexbox } = await createContentForComponent( editor );

				await openCreateComponentFromContextMenu( flexbox, page );
				innerInstanceId = await createComponent( page, editor, innerComponentName );
			} );

			await test.step( 'Expose heading text prop on inner component', async () => {
				const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
				await heading.click();

				await editor.v4Panel.selectPanelTab( 'general' );

				await createOverridableProp( page, propLabel );

				await exitComponentEditMode( editor );
			} );

			await test.step( 'Create outer component wrapping inner instance', async () => {
				outerComponentRootElement = ( await editor.getElementParent( innerInstanceId ) ).id;
				const navigatorItem = await getNavigationItem( page, outerComponentRootElement );

				await openCreateComponentFromContextMenu( navigatorItem, page );
				await createComponent( page, editor, outerComponentName );

				const backButton = page.locator( EditorSelectors.components.exitEditModeButton );
				await expect( backButton ).toBeVisible( { timeout: timeouts.longAction } );
			} );

			await test.step( 'Expose inner component prop on outer component', async () => {
				const navigatorWrapper = page.locator( EditorSelectors.navigator.wrapper );
				const innerComponentNavItem = navigatorWrapper.locator( '.elementor-navigator__item' ).filter( { hasText: innerComponentName } );
				await innerComponentNavItem.click();

				await createOverridableProp( page, propLabel );
			} );

			await test.step( 'Verify nested prop is exposed', async () => {
				await verifyPropsAreOverridable( {
					page,
					expectedPropsCount: 1,
					props: [ { originalPropLabel: propLabel, overridablePropLabel: propLabel } ],
				} );
			} );

			await test.step( 'Delete inner component instance', async () => {
				await editor.removeElement( innerInstanceId );
			} );

			await test.step( 'Verify inner component is gone from canvas', async () => {
				const innerInstance = editor.getFrame().locator( `[data-id="${ innerInstanceId }"]` );
				await expect( innerInstance ).toBeHidden( { timeout: timeouts.longAction } );
			} );

			await test.step( 'Verify prop is no longer overridable after delete', async () => {
				const outerComponentNavItem = await getNavigationItem( page, outerComponentRootElement );
				await outerComponentNavItem.click();

				await verifyPropsAreNotOverridable( {
					page,
					expectedPropsCount: 0,
					props: [ { originalPropLabel: propLabel, overridablePropLabel: propLabel } ],
					checkPropertiesPanelOnly: true,
				} );
			} );

			await test.step( 'Undo delete', async () => {
				await editor.undo();
			} );

			await test.step( 'Verify inner component is restored on canvas', async () => {
				const innerInstance = editor.getFrame().locator( `[data-id="${ innerInstanceId }"]` );
				await expect( innerInstance ).toBeVisible( { timeout: timeouts.longAction } );
			} );

			await test.step( 'Verify overridable prop is restored on outer component', async () => {
				const navigatorWrapper = page.locator( EditorSelectors.navigator.wrapper );
				const innerComponentNavItem = navigatorWrapper.locator( '.elementor-navigator__item' ).filter( { hasText: innerComponentName } );
				await innerComponentNavItem.click();

				await verifyPropsAreOverridable( {
					page,
					expectedPropsCount: 1,
					props: [ { originalPropLabel: propLabel, overridablePropLabel: propLabel } ],
				} );
			} );

			await test.step( 'Redo delete', async () => {
				await editor.redo();
			} );

			await test.step( 'Verify inner component and prop are both gone again', async () => {
				await test.step( 'Verify inner component is not displayed on canvas', async () => {
					const innerInstance = editor.getFrame().locator( `[data-id="${ innerInstanceId }"]` );
					await expect( innerInstance ).toBeHidden( { timeout: timeouts.longAction } );
				} );

				await test.step( 'Verify prop is no longer overridable after redo delete', async () => {
					const outerComponentNavItem = await getNavigationItem( page, outerComponentRootElement );
					await outerComponentNavItem.click();

					await verifyPropsAreNotOverridable( {
						page,
						expectedPropsCount: 0,
						props: [ { originalPropLabel: propLabel, overridablePropLabel: propLabel } ],
						checkPropertiesPanelOnly: true,
					} );
				} );
			} );
		} );
	} );
} );
