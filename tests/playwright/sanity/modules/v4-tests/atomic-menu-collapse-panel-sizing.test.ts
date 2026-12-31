import { expect, type BrowserContext, type Locator } from '@playwright/test';
import { parallelTest as test } from '../../../parallelTest';
import WpAdminPage from '../../../pages/wp-admin-page';
import EditorPage from '../../../pages/editor-page';
import { wpCli } from '../../../assets/wp-cli';
import { SizeSectionLabel } from '../../../pages/atomic-elements-panel/style-tab';
import { UNITS } from './typography/typography-constants';
import {
	addMenu,
	DESKTOP,
	getChildId,
	getItems,
	getMenuRoot,
	getNav,
	getToggle,
	MOBILE,
	setMenuSettings,
	styleItemsLayout,
	TABLET,
	viewFrontend,
} from './atomic-menu-collapse-helpers';

const LONG_LABEL = 'A very long menu label that keeps going and going and going and going and going and going and going and going and going';

test.describe( 'Atomic Menu toggle and collapse - Collapsed panel sizing @atomic-widgets', () => {
	let editor: EditorPage;
	let wpAdmin: WpAdminPage;
	let context: BrowserContext;

	const addMenuInFlexParent = async (): Promise<string> => {
		const flexboxId = await editor.v4Panel.addAtomicElementFromPanel( 'e-flexbox' );

		await editor.selectElement( flexboxId );

		const menuId = await addMenu( editor );

		await expect( getMenuRoot( editor, menuId ).locator( '..' ) ).toHaveAttribute( 'data-id', flexboxId );

		return menuId;
	};

	const openCollapsedFrontend = async (): Promise<Locator> => {
		await viewFrontend( editor );
		await editor.page.setViewportSize( TABLET );

		const nav = getNav( editor );

		await getToggle( nav ).click();
		await expect( getItems( nav ) ).toBeVisible();

		return nav;
	};

	const setParentStyle = async ( nav: Locator, styles: Record<string, string> ) => {
		await nav.locator( '..' ).evaluate( ( parent, values ) => {
			Object.assign( ( parent as HTMLElement ).style, values );
		}, styles );
	};

	const setFirstLabel = async ( items: Locator, text: string ) => {
		await items.evaluate( ( list, value ) => {
			const walker = document.createTreeWalker( list, NodeFilter.SHOW_TEXT );
			let node = walker.nextNode();

			while ( node ) {
				if ( node.textContent?.trim() ) {
					node.textContent = value;
					return;
				}

				node = walker.nextNode();
			}
		}, text );
	};

	const getWidth = async ( locator: Locator ): Promise<number> => ( await locator.boundingBox() )!.width;

	const isClipped = async ( items: Locator ): Promise<boolean> => {
		return await items.evaluate( ( el ) => el.scrollWidth > el.clientWidth + 1 );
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

	test( 'Panel in a thin parent keeps its labels unclipped and wider than the toggle', async () => {
		// Arrange
		await addMenuInFlexParent();

		const nav = await openCollapsedFrontend();
		const items = getItems( nav );

		// Act
		await setParentStyle( nav, { width: '120px' } );

		// Assert
		expect( await getWidth( items ) ).toBeGreaterThan( await getWidth( getToggle( nav ) ) );
		expect( await isClipped( items ) ).toBe( false );
	} );

	test( 'Panel in a wide parent hugs its content instead of stretching to the parent', async () => {
		// Arrange
		await addMenuInFlexParent();

		const nav = await openCollapsedFrontend();

		// Act
		await setParentStyle( nav, { width: '100%', justifyContent: 'space-between' } );

		// Assert
		const parentWidth = await getWidth( nav.locator( '..' ) );

		expect( await getWidth( getItems( nav ) ) ).toBeLessThan( parentWidth / 2 );
	} );

	test( 'Panel width grows with the widest label', async () => {
		// Arrange
		await addMenuInFlexParent();

		const nav = await openCollapsedFrontend();
		const items = getItems( nav );
		const widthBefore = await getWidth( items );

		// Act
		await setFirstLabel( items, 'A noticeably wider label than the defaults' );

		// Assert
		expect( await getWidth( items ) ).toBeGreaterThan( widthBefore );
	} );

	test( 'A very long label stays within the viewport and is not clipped', async () => {
		// Arrange
		await addMenuInFlexParent();

		const nav = await openCollapsedFrontend();
		const items = getItems( nav );

		// Act
		await setFirstLabel( items, LONG_LABEL );

		// Assert
		expect( await getWidth( items ) ).toBeLessThanOrEqual( TABLET.width + 1 );
		expect( await isClipped( items ) ).toBe( false );
	} );

	test( 'Multi-word label stays on one line inside a row flex parent', async () => {
		// Arrange
		await addMenuInFlexParent();

		const nav = await openCollapsedFrontend();
		const items = getItems( nav );
		const firstEntry = items.locator( ':scope > li' ).first();
		const secondEntry = items.locator( ':scope > li' ).nth( 1 );

		// Act
		await setParentStyle( nav, { display: 'flex', flexDirection: 'row', alignItems: 'flex-start' } );
		await setFirstLabel( items, 'About Our Team' );

		// Assert
		const firstBox = ( await firstEntry.boundingBox() )!;
		const secondBox = ( await secondEntry.boundingBox() )!;

		expect( firstBox.height ).toBeLessThanOrEqual( secondBox.height + 2 );
		expect( await getWidth( items ) ).toBeGreaterThan( await getWidth( getToggle( nav ) ) );
	} );

	test( 'A width set on the items overrides the collapsed default', async () => {
		// Arrange
		const menuId = await addMenuInFlexParent();
		const itemsId = await getChildId( getMenuRoot( editor, menuId ), 'e-menu-items' );

		// Act
		await editor.selectElement( itemsId );
		await editor.v4Panel.openTab( 'style' );
		await editor.v4Panel.style.openSection( 'Size' );
		await editor.v4Panel.style.setSizeSectionValue( SizeSectionLabel.WIDTH, 200, UNITS.px );

		const nav = await openCollapsedFrontend();

		// Assert
		expect( Math.round( await getWidth( getItems( nav ) ) ) ).toBe( 200 );
	} );

	test( 'In Flow panel renders below the toggle and hugs its content', async () => {
		// Arrange
		const menuId = await addMenuInFlexParent();

		await setMenuSettings( editor, menuId, { 'collapsed-position': 'in-flow' } );

		const nav = await openCollapsedFrontend();
		const toggleBox = ( await getToggle( nav ).boundingBox() )!;
		const itemsBox = ( await getItems( nav ).boundingBox() )!;

		// Assert
		await expect( getItems( nav ) ).not.toHaveCSS( 'position', 'absolute' );
		expect( itemsBox.y ).toBeGreaterThanOrEqual( toggleBox.y + toggleBox.height - 1 );
		expect( itemsBox.width ).toBeLessThan( ( await getWidth( nav ) ) / 2 );
	} );

	test( 'RTL panel hugs its content and stays anchored to the inline start', async () => {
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

		expect( itemsBox.width ).toBeLessThan( navBox.width / 2 );
		expect( Math.abs( ( itemsBox.x + itemsBox.width ) - ( navBox.x + navBox.width ) ) ).toBeLessThan( 2 );
	} );

	test( 'Panel keeps the column default and the author row at mobile when collapsing at mobile', async () => {
		// Arrange
		const menuId = await addMenu( editor );

		await setMenuSettings( editor, menuId, { 'collapse-breakpoint': 'mobile' } );
		await viewFrontend( editor );

		// Assert - above mobile the menu is not collapsed
		await editor.page.setViewportSize( TABLET );
		await expect( getToggle( getNav( editor ) ) ).toBeHidden();
		await expect( getItems( getNav( editor ) ) ).toHaveCSS( 'flex-direction', 'row' );

		// Assert - at mobile it stacks
		await editor.page.setViewportSize( MOBILE );
		await getToggle( getNav( editor ) ).click();
		await expect( getItems( getNav( editor ) ) ).toHaveCSS( 'flex-direction', 'column' );
	} );

	test( 'Author row at mobile wins over the collapsed column default at mobile', async () => {
		// Arrange
		const menuId = await addMenu( editor );

		await setMenuSettings( editor, menuId, { 'collapse-breakpoint': 'mobile' } );
		await styleItemsLayout( editor, menuId, 'row', 'mobile' );
		await viewFrontend( editor );

		// Act
		await editor.page.setViewportSize( MOBILE );
		await getToggle( getNav( editor ) ).click();

		// Assert
		await expect( getItems( getNav( editor ) ) ).toHaveCSS( 'flex-direction', 'row' );
	} );

	test( 'With no collapse the items keep their row layout and no toggle shows at mobile', async () => {
		// Arrange
		const menuId = await addMenu( editor );

		await setMenuSettings( editor, menuId, { 'collapse-breakpoint': 'none' } );
		await viewFrontend( editor );

		// Act
		await editor.page.setViewportSize( MOBILE );

		// Assert
		await expect( getToggle( getNav( editor ) ) ).toBeHidden();
		await expect( getItems( getNav( editor ) ) ).toBeVisible();
		await expect( getItems( getNav( editor ) ) ).toHaveCSS( 'flex-direction', 'row' );
	} );

	test( 'An author column on desktop and an author row at tablet resolve per breakpoint', async () => {
		// Arrange
		const menuId = await addMenu( editor );

		await styleItemsLayout( editor, menuId, 'column' );
		await styleItemsLayout( editor, menuId, 'row', 'tablet' );
		await viewFrontend( editor );

		// Assert - desktop
		await editor.page.setViewportSize( DESKTOP );
		await expect( getItems( getNav( editor ) ) ).toHaveCSS( 'flex-direction', 'column' );

		// Assert - collapsed tablet
		await editor.page.setViewportSize( TABLET );
		await getToggle( getNav( editor ) ).click();
		await expect( getItems( getNav( editor ) ) ).toHaveCSS( 'flex-direction', 'row' );
	} );
} );
