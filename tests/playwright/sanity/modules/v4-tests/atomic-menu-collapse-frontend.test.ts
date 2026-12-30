import { expect, type BrowserContext } from '@playwright/test';
import { parallelTest as test } from '../../../parallelTest';
import WpAdminPage from '../../../pages/wp-admin-page';
import EditorPage from '../../../pages/editor-page';
import { wpCli } from '../../../assets/wp-cli';
import {
	addMenu,
	DESKTOP,
	type EditorWindow,
	getChildId,
	getItems,
	getMenuRoot,
	getNav,
	getToggle,
	MOBILE,
	setMenuSettings,
	TABLET,
	viewFrontend,
} from './atomic-menu-collapse-helpers';

const OUTSIDE_CLICK_OFFSET = 5;

test.describe( 'Atomic Menu toggle and collapse - Frontend @atomic-widgets', () => {
	let editor: EditorPage;
	let wpAdmin: WpAdminPage;
	let context: BrowserContext;

	const linkFirstItem = async ( menuId: string ) => {
		const firstItemId = await getChildId( getMenuRoot( editor, menuId ), 'e-menu-item' );

		await editor.applyElementSettings( firstItemId, {
			link: {
				$$type: 'link',
				value: { destination: { $$type: 'url', value: 'https://example.com/home' } },
			},
		} );

		await expect( getMenuRoot( editor, menuId ).locator( 'a[href="https://example.com/home"]' ) ).toHaveCount( 1 );
	};

	test.beforeEach( async ( { browser, apiRequests }, testInfo ) => {
		await wpCli( 'wp elementor experiments activate e_atomic_elements' );

		context = await browser.newContext();
		const page = await context.newPage();

		wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		editor = await wpAdmin.openNewPage();
	} );

	test.afterEach( async () => {
		await wpAdmin.resetExperiments();
		await context.close();
	} );

	test( 'Toggle opens and closes the collapsed menu and updates aria-expanded and the label', async () => {
		// Arrange
		await addMenu( editor );
		await viewFrontend( editor );

		const nav = getNav( editor );
		const toggle = getToggle( nav );

		// Assert - desktop
		await editor.page.setViewportSize( DESKTOP );
		await expect( toggle ).toBeHidden();
		await expect( getItems( nav ) ).toBeVisible();

		// Act - tablet
		await editor.page.setViewportSize( TABLET );

		// Assert
		await expect( toggle ).toBeVisible();
		await expect( getItems( nav ) ).toBeHidden();
		await expect( toggle ).toHaveAttribute( 'aria-expanded', 'false' );
		await expect( toggle ).toHaveAttribute( 'aria-label', 'Open menu' );

		const itemsId = await getItems( nav ).getAttribute( 'id' );

		await expect( toggle ).toHaveAttribute( 'aria-controls', itemsId as string );

		// Act - open
		await toggle.click();

		// Assert
		await expect( getItems( nav ) ).toBeVisible();
		await expect( toggle ).toHaveAttribute( 'aria-expanded', 'true' );
		await expect( toggle ).toHaveAttribute( 'aria-label', 'Close menu' );

		// Act - close
		await toggle.click();

		// Assert
		await expect( getItems( nav ) ).toBeHidden();
		await expect( toggle ).toHaveAttribute( 'aria-expanded', 'false' );
		await expect( toggle ).toHaveAttribute( 'aria-label', 'Open menu' );
	} );

	test( 'Collapse also applies at mobile and goes back to the full menu on desktop', async () => {
		// Arrange
		await addMenu( editor );
		await viewFrontend( editor );

		const nav = getNav( editor );

		// Act & Assert
		await editor.page.setViewportSize( MOBILE );
		await expect( getToggle( nav ) ).toBeVisible();
		await expect( getItems( nav ) ).toBeHidden();

		await editor.page.setViewportSize( DESKTOP );
		await expect( getToggle( nav ) ).toBeHidden();
		await expect( getItems( nav ) ).toBeVisible();
	} );

	test( 'Toggle is operable by keyboard, Escape closes and returns focus to the toggle', async () => {
		// Arrange
		const menuId = await addMenu( editor );

		await linkFirstItem( menuId );
		await viewFrontend( editor );
		await editor.page.setViewportSize( TABLET );

		const nav = getNav( editor );
		const toggle = getToggle( nav );

		// Act - reach the toggle with the keyboard and open it
		await toggle.focus();
		await editor.page.keyboard.press( 'Enter' );

		// Assert - open, and focus moves to the first link
		await expect( getItems( nav ) ).toBeVisible();
		await expect( toggle ).toHaveAttribute( 'aria-expanded', 'true' );
		await expect( nav.locator( 'a' ).first() ).toBeFocused();

		// Act - Escape
		await editor.page.keyboard.press( 'Escape' );

		// Assert
		await expect( getItems( nav ) ).toBeHidden();
		await expect( toggle ).toBeFocused();

		// Act - Space also operates it
		await editor.page.keyboard.press( 'Space' );

		// Assert
		await expect( toggle ).toHaveAttribute( 'aria-expanded', 'true' );
	} );

	test( 'Overlay floats over the page and closes on outside click', async () => {
		// Arrange
		await addMenu( editor );
		await viewFrontend( editor );
		await editor.page.setViewportSize( TABLET );

		const nav = getNav( editor );
		const items = getItems( nav );
		const heightClosed = ( await nav.boundingBox() )!.height;

		// Act
		await getToggle( nav ).click();

		// Assert
		await expect( items ).toBeVisible();
		await expect( items ).toHaveCSS( 'position', 'absolute' );
		expect( ( await nav.boundingBox() )!.height ).toBe( heightClosed );

		// Act
		await editor.page.mouse.click( OUTSIDE_CLICK_OFFSET, TABLET.height - OUTSIDE_CLICK_OFFSET );

		// Assert
		await expect( items ).toBeHidden();
	} );

	test( 'In Flow pushes the content down and ignores outside clicks', async () => {
		// Arrange
		const menuId = await addMenu( editor );

		await setMenuSettings( editor, menuId, { 'collapsed-position': 'in-flow' } );
		await viewFrontend( editor );
		await editor.page.setViewportSize( TABLET );

		const nav = getNav( editor );
		const items = getItems( nav );
		const heightClosed = ( await nav.boundingBox() )!.height;

		// Act
		await getToggle( nav ).click();

		// Assert
		await expect( items ).toBeVisible();
		await expect( items ).not.toHaveCSS( 'position', 'absolute' );
		expect( ( await nav.boundingBox() )!.height ).toBeGreaterThan( heightClosed );

		// Act
		await editor.page.mouse.click( OUTSIDE_CLICK_OFFSET, TABLET.height - OUTSIDE_CLICK_OFFSET );

		// Assert
		await expect( items ).toBeVisible();
	} );

	test( 'RTL: the overlay anchors to the inline start and the toggle stays reachable', async () => {
		// Arrange
		await addMenu( editor );
		await viewFrontend( editor );
		await editor.page.setViewportSize( TABLET );
		await editor.page.evaluate( () => {
			document.documentElement.dir = 'rtl';
		} );

		const nav = getNav( editor );

		// Act
		await getToggle( nav ).click();

		// Assert
		const navBox = ( await nav.boundingBox() )!;
		const itemsBox = ( await getItems( nav ).boundingBox() )!;

		expect( Math.abs( ( itemsBox.x + itemsBox.width ) - ( navBox.x + navBox.width ) ) ).toBeLessThan( 2 );
		await expect( getToggle( nav ) ).toBeVisible();
	} );

	test( 'A custom id on the menu items is what aria-controls points to', async () => {
		// Arrange
		const menuId = await addMenu( editor );
		const itemsId = await getChildId( getMenuRoot( editor, menuId ), 'e-menu-items' );

		await editor.applyElementSettings( itemsId, { _cssid: { $$type: 'string', value: 'my-items' } } );
		await viewFrontend( editor );
		await editor.page.setViewportSize( TABLET );

		// Assert
		await expect( getItems( getNav( editor ) ) ).toHaveAttribute( 'id', 'my-items' );
		await expect( getToggle( getNav( editor ) ) ).toHaveAttribute( 'aria-controls', 'my-items' );
	} );

	test( 'The button keeps its accessible name when both toggle containers are emptied', async () => {
		// Arrange
		const menuId = await addMenu( editor );
		const menu = getMenuRoot( editor, menuId );

		for ( const type of [ 'e-menu-toggle-closed', 'e-menu-toggle-open' ] ) {
			const containerId = await getChildId( menu, type );

			await editor.page.evaluate( ( id ) => {
				const { $e, elementor } = window as unknown as EditorWindow;
				const parent = elementor.getContainer( id ) as { children: unknown[] };

				$e.run( 'document/elements/delete', { container: parent.children[ 0 ] } );
			}, containerId );
		}

		await viewFrontend( editor );
		await editor.page.setViewportSize( TABLET );

		// Assert
		await expect( getToggle( getNav( editor ) ) ).toHaveAccessibleName( 'Open menu' );
	} );

	test( 'Two menus on one page toggle independently', async () => {
		// Arrange
		await addMenu( editor );
		await editor.selectElement( await editor.addElement( { elType: 'e-div-block' }, 'document' ) );
		await editor.v4Panel.addAtomicElementFromPanel( 'e-menu' );
		await expect( editor.getPreviewFrame().locator( '[data-element_type="e-menu"]' ) ).toHaveCount( 2 );
		await viewFrontend( editor );
		await editor.page.setViewportSize( TABLET );

		const first = getNav( editor, 0 );
		const second = getNav( editor, 1 );

		// Act
		await getToggle( first ).click();

		// Assert
		await expect( getItems( first ) ).toBeVisible();
		await expect( getItems( second ) ).toBeHidden();
		await expect( getItems( first ) ).not.toHaveAttribute( 'id', ( await getItems( second ).getAttribute( 'id' ) ) as string );
	} );

	test( 'The collapse follows the viewport, not a narrow container', async () => {
		// Arrange
		const menuId = await addMenu( editor );
		const container = getMenuRoot( editor, menuId ).locator( '..' );
		const containerId = await container.getAttribute( 'data-id' ) as string;

		await editor.applyElementSettings( containerId, {
			size: { $$type: 'size', value: { size: 300, unit: 'px' } },
		} );
		await viewFrontend( editor );
		await editor.page.setViewportSize( DESKTOP );

		// Assert
		await expect( getToggle( getNav( editor ) ) ).toBeHidden();
		await expect( getItems( getNav( editor ) ) ).toBeVisible();
	} );

	test( 'A menu saved without a toggle keeps its links visible on small screens', async () => {
		// Arrange
		const menuId = await addMenu( editor );
		const toggleId = await getChildId( getMenuRoot( editor, menuId ), 'e-menu-toggle' );

		await editor.page.evaluate( ( id ) => {
			const { $e, elementor } = window as unknown as EditorWindow;
			const toggle = elementor.getContainer( id ) as { model: { set: ( key: string, value: boolean ) => void } };

			toggle.model.set( 'isLocked', false );
			$e.run( 'document/elements/delete', { container: toggle } );
		}, toggleId );

		await expect( getMenuRoot( editor, menuId ).locator( '[data-element_type="e-menu-toggle"]' ) ).toHaveCount( 0 );

		// Act
		await viewFrontend( editor );
		await editor.page.setViewportSize( TABLET );

		// Assert
		await expect( getNav( editor ).locator( 'button' ) ).toHaveCount( 0 );
		await expect( getItems( getNav( editor ) ) ).toBeVisible();
		await expect( getNav( editor ).locator( 'ul > li' ) ).toHaveText( [ 'Home', 'Services', 'About', 'Contact' ] );
	} );

	test( 'Without JavaScript the menu items stay visible and no toggle is shown', async ( { browser } ) => {
		// Arrange
		await addMenu( editor );
		await viewFrontend( editor );

		const url = editor.page.url();
		const noScriptContext = await browser.newContext( { javaScriptEnabled: false, viewport: TABLET } );
		const noScriptPage = await noScriptContext.newPage();

		// Act
		await noScriptPage.goto( url );

		// Assert
		const nav = noScriptPage.locator( 'nav.e-menu' );

		await expect( nav.locator( ':scope > ul' ) ).toBeVisible();
		await expect( nav.locator( ':scope > button[type="button"]' ) ).toBeHidden();

		await noScriptContext.close();
	} );

	test( 'Saving and reloading the editor does not duplicate the toggle', async () => {
		// Arrange
		const menuId = await addMenu( editor );

		await editor.publishPage();

		// Act
		await editor.page.reload();
		await editor.waitForPanelToLoad();

		// Assert
		await expect( getMenuRoot( editor, menuId ).locator( '[data-element_type="e-menu-toggle"]' ) ).toHaveCount( 1 );
	} );
} );
