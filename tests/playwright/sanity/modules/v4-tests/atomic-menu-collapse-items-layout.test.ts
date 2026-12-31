import { expect, type BrowserContext } from '@playwright/test';
import { parallelTest as test } from '../../../parallelTest';
import WpAdminPage from '../../../pages/wp-admin-page';
import EditorPage from '../../../pages/editor-page';
import { wpCli } from '../../../assets/wp-cli';
import { DisplayValue } from '../../../pages/atomic-elements-panel/style-tab';
import { UNITS } from './typography/typography-constants';
import {
	addMenu,
	DESKTOP,
	getChildId,
	getItems,
	getMenuRoot,
	getNav,
	getToggle,
	styleItemsLayout,
	TABLET,
	viewFrontend,
} from './atomic-menu-collapse-helpers';

test.describe( 'Atomic Menu toggle and collapse - Items layout styling @atomic-widgets', () => {
	let editor: EditorPage;
	let wpAdmin: WpAdminPage;
	let context: BrowserContext;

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

	test( 'Author direction on the items container takes effect on desktop', async () => {
		// Arrange
		const menuId = await addMenu( editor );

		// Act
		await styleItemsLayout( editor, menuId, 'column' );
		await viewFrontend( editor );
		await editor.page.setViewportSize( DESKTOP );

		// Assert
		await expect( getItems( getNav( editor ) ) ).toHaveCSS( 'flex-direction', 'column' );
	} );

	test( 'The collapsed menu stacks the items by default', async () => {
		// Arrange
		await addMenu( editor );
		await viewFrontend( editor );

		// Act
		await editor.page.setViewportSize( DESKTOP );

		await expect( getItems( getNav( editor ) ) ).toHaveCSS( 'flex-direction', 'row' );

		await editor.page.setViewportSize( TABLET );
		await getToggle( getNav( editor ) ).click();

		// Assert
		await expect( getItems( getNav( editor ) ) ).toHaveCSS( 'flex-direction', 'column' );
	} );

	test( 'The collapsed menu opens on an opaque panel under the toggle', async () => {
		// Arrange
		await addMenu( editor );
		await viewFrontend( editor );

		// Act
		await editor.page.setViewportSize( DESKTOP );

		await expect( getItems( getNav( editor ) ) ).toHaveCSS( 'background-color', 'rgba(0, 0, 0, 0)' );
		await expect( getItems( getNav( editor ) ) ).toHaveCSS( 'margin-top', '0px' );

		await editor.page.setViewportSize( TABLET );
		await getToggle( getNav( editor ) ).click();

		// Assert
		await expect( getItems( getNav( editor ) ) ).toHaveCSS( 'background-color', 'rgb(255, 255, 255)' );
		await expect( getItems( getNav( editor ) ) ).toHaveCSS( 'margin-top', '16px' );
	} );

	test( 'Author background and margin on the items override the collapsed panel defaults', async () => {
		// Arrange
		const menuId = await addMenu( editor );
		const itemsId = await getChildId( getMenuRoot( editor, menuId ), 'e-menu-items' );

		// Act
		await editor.selectElement( itemsId );
		await editor.v4Panel.openTab( 'style' );
		await editor.v4Panel.style.openSection( 'Background' );
		await editor.v4Panel.style.setBackgroundColor( '#2B1D16' );
		await editor.v4Panel.style.closeSection( 'Background' );
		await editor.v4Panel.style.openSection( 'Spacing' );
		await editor.v4Panel.style.setSpacingSectionValue( 'Margin', 'Top', 4, UNITS.px );
		await viewFrontend( editor );
		await editor.page.setViewportSize( TABLET );
		await getToggle( getNav( editor ) ).click();

		// Assert
		await expect( getItems( getNav( editor ) ) ).toHaveCSS( 'background-color', 'rgb(43, 29, 22)' );
		await expect( getItems( getNav( editor ) ) ).toHaveCSS( 'margin-top', '4px' );
	} );

	test( 'Author layout on the items overrides the collapsed default at the breakpoint', async () => {
		// Arrange
		const menuId = await addMenu( editor );

		// Act
		await styleItemsLayout( editor, menuId, 'row', 'tablet' );
		await viewFrontend( editor );
		await editor.page.setViewportSize( TABLET );
		await getToggle( getNav( editor ) ).click();

		// Assert
		await expect( getItems( getNav( editor ) ) ).toHaveCSS( 'flex-direction', 'row' );
	} );

	test( 'Desktop row layout on the items still stacks as a column when collapsed', async () => {
		// Arrange
		const menuId = await addMenu( editor );

		// Act
		await styleItemsLayout( editor, menuId, 'row' );
		await viewFrontend( editor );
		await editor.page.setViewportSize( TABLET );
		await getToggle( getNav( editor ) ).click();

		// Assert
		await expect( getItems( getNav( editor ) ) ).toHaveCSS( 'flex-direction', 'column' );
	} );

	test( 'Collapsed menu inside a flex parent shows full labels without clipping', async () => {
		// Arrange
		const flexboxId = await editor.v4Panel.addAtomicElementFromPanel( 'e-flexbox' );

		await editor.selectElement( flexboxId );
		const menuId = await addMenu( editor );
		await expect( getMenuRoot( editor, menuId ).locator( '..' ) ).toHaveAttribute( 'data-id', flexboxId );

		// Act
		await viewFrontend( editor );
		await editor.page.setViewportSize( TABLET );

		const nav = getNav( editor );
		const toggle = getToggle( nav );
		const items = getItems( nav );

		await toggle.click();
		await expect( items ).toBeVisible();

		// Assert
		const toggleBox = ( await toggle.boundingBox() )!;
		const itemsBox = ( await items.boundingBox() )!;
		const { scrollWidth, clientWidth } = await items.evaluate( ( el ) => ( {
			scrollWidth: el.scrollWidth,
			clientWidth: el.clientWidth,
		} ) );

		expect( itemsBox.width ).toBeGreaterThan( toggleBox.width );
		expect( scrollWidth ).toBeLessThanOrEqual( clientWidth + 1 );
	} );

	test( 'A value set at the tablet breakpoint applies only at and below it', async () => {
		// Arrange
		const menuId = await addMenu( editor );
		const itemsId = await getChildId( getMenuRoot( editor, menuId ), 'e-menu-items' );

		// Act
		await editor.selectElement( itemsId );
		await editor.changeResponsiveView( 'tablet' );
		await editor.v4Panel.openTab( 'style' );
		await editor.v4Panel.style.openSection( 'Layout' );
		await editor.v4Panel.style.setLayoutSectionValue( DisplayValue.FLEX, { flexWrap: 'wrap' } );
		await editor.changeResponsiveView( 'desktop' );
		await viewFrontend( editor );

		// Assert
		await editor.page.setViewportSize( DESKTOP );
		await expect( getItems( getNav( editor ) ) ).toHaveCSS( 'flex-wrap', 'nowrap' );

		await editor.page.setViewportSize( TABLET );
		await expect( getItems( getNav( editor ) ) ).toHaveCSS( 'flex-wrap', 'wrap' );
	} );

	test( 'Deselecting the active direction unsets the author value', async () => {
		// Arrange
		const menuId = await addMenu( editor );

		await styleItemsLayout( editor, menuId, 'column' );

		// Act
		const directionControl = await editor.v4Panel.style.getControlByLabel( 'Layout', 'direction' );

		await directionControl.locator( 'button[value="column"]' ).click();
		await viewFrontend( editor );
		await editor.page.setViewportSize( DESKTOP );

		// Assert
		await expect( getItems( getNav( editor ) ) ).toHaveCSS( 'flex-direction', 'row' );
	} );

	test( 'Current state styles apply only while the current class is present', async () => {
		// Arrange
		const menuId = await addMenu( editor );
		const firstItemId = await getChildId( getMenuRoot( editor, menuId ), 'e-menu-item' );
		const currentColor = 'rgb(255, 0, 0)';

		await editor.selectElement( firstItemId );
		await editor.v4Panel.openTab( 'style' );
		await editor.v4Panel.style.selectClassState( 'current' );
		await editor.v4Panel.style.openSection( 'Typography' );
		await editor.v4Panel.style.setFontColor( '#ff0000' );
		await viewFrontend( editor );

		const frontendUrl = editor.page.url();

		await editor.page.goBack();
		await editor.waitForPanelToLoad();
		await editor.applyElementSettings( firstItemId, {
			link: {
				$$type: 'link',
				value: { destination: { $$type: 'url', value: frontendUrl } },
			},
		} );

		// Act
		await viewFrontend( editor );

		const item = getNav( editor ).locator( '[data-element_type="e-menu-item"]' ).first();

		// Assert
		await expect( item ).toHaveClass( /e--current/ );
		await expect( item ).toHaveCSS( 'color', currentColor );

		await item.evaluate( ( element ) => element.classList.remove( 'e--current' ) );

		await expect( item ).not.toHaveCSS( 'color', currentColor );
	} );
} );
