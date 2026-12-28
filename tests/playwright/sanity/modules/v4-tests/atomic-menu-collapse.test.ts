import { expect, type BrowserContext, type Locator } from '@playwright/test';
import { parallelTest as test } from '../../../parallelTest';
import WpAdminPage from '../../../pages/wp-admin-page';
import EditorPage from '../../../pages/editor-page';
import { wpCli } from '../../../assets/wp-cli';
import { DisplayValue, SizeSectionLabel } from '../../../pages/atomic-elements-panel/style-tab';
import { UNITS } from './typography/typography-constants';

type EditorWindow = {
	$e: { run: ( cmd: string, args?: unknown ) => void };
	elementor: {
		getContainer: ( id: string ) => unknown;
		config: { elements: Record<string, unknown> };
	};
};

const DESKTOP = { width: 1280, height: 800 };
const TABLET = { width: 900, height: 800 };
const MOBILE = { width: 400, height: 800 };
const OUTSIDE_CLICK_OFFSET = 5;
const CONSTRAINED_CONTAINER_WIDTH_PX = 710;
const SUBPIXEL_TOLERANCE_PX = 1;
const DEFAULT_MENU_ENTRY_COUNT = 4;
const SINGLE_ROW_COUNT = 1;
const MIN_WRAPPED_ROW_COUNT = 2;
const TWELVE_MENU_LABELS = [
	'Home',
	'Products',
	'Our sourdough',
	'Daily menu',
	'Catering',
	'Wholesale',
	'Workshops',
	'Our story',
	'Locations',
	'Gift cards',
	'Journal',
	'Contact',
];

test.describe( 'Atomic Menu toggle and collapse @atomic-widgets', () => {
	let editor: EditorPage;
	let wpAdmin: WpAdminPage;
	let context: BrowserContext;

	const getMenuRoot = ( menuId: string ): Locator => {
		return editor.getPreviewFrame().locator( editor.getWidgetSelector( menuId ) );
	};

	const addMenu = async (): Promise<string> => {
		const menuId = await editor.v4Panel.addAtomicElementFromPanel( 'e-menu' );

		await expect( getMenuRoot( menuId ) ).toHaveJSProperty( 'tagName', 'NAV' );

		return menuId;
	};

	const getChildId = async ( root: Locator, elementType: string ): Promise<string> => {
		return await root.locator( `[data-element_type="${ elementType }"]` ).first().getAttribute( 'data-id' ) as string;
	};

	const linkFirstItem = async ( menuId: string ) => {
		const firstItemId = await getChildId( getMenuRoot( menuId ), 'e-menu-item' );

		await editor.applyElementSettings( firstItemId, {
			link: {
				$$type: 'link',
				value: { destination: { $$type: 'url', value: 'https://example.com/home' } },
			},
		} );

		await expect( getMenuRoot( menuId ).locator( 'a[href="https://example.com/home"]' ) ).toHaveCount( 1 );
	};

	const setMenuSettings = async ( menuId: string, settings: Record<string, string> ) => {
		const typed = Object.fromEntries(
			Object.entries( settings ).map( ( [ key, value ] ) => [ key, { $$type: 'string', value } ] ),
		);

		await editor.applyElementSettings( menuId, typed );
	};

	const styleItemsLayout = async ( menuId: string, flexDirection: 'row' | 'column', breakpoint?: 'tablet' | 'mobile' ) => {
		const itemsId = await getChildId( getMenuRoot( menuId ), 'e-menu-items' );

		await editor.selectElement( itemsId );

		if ( breakpoint ) {
			await editor.changeResponsiveView( breakpoint );
		}

		await editor.v4Panel.openTab( 'style' );
		await editor.v4Panel.style.openSection( 'Layout' );
		await editor.v4Panel.style.setLayoutSectionValue( DisplayValue.FLEX, { flexDirection } );

		if ( breakpoint ) {
			await editor.changeResponsiveView( 'desktop' );
		}
	};

	const viewFrontend = async () => {
		await editor.publishAndViewPage();
		await editor.waitForFrontendFonts();
	};

	const getNav = ( index = 0 ): Locator => editor.page.locator( 'nav.e-menu' ).nth( index );
	const getToggle = ( nav: Locator ): Locator => nav.locator( ':scope > button[type="button"]' );
	const getItems = ( nav: Locator ): Locator => nav.locator( ':scope > ul' );

	test.beforeEach( async ( { browser, apiRequests }, testInfo ) => {
		await wpCli( 'wp elementor experiments activate e_atomic_elements,e_nav_menu' );

		context = await browser.newContext();
		const page = await context.newPage();

		wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		editor = await wpAdmin.openNewPage();
	} );

	test.afterEach( async () => {
		await wpAdmin.resetExperiments();
		await context.close();
	} );

	test.describe( 'Editor', () => {
		test( 'A new menu contains the locked toggle with closed and open content, after the items', async () => {
			// Arrange
			const menuId = await addMenu();
			const menu = getMenuRoot( menuId );

			// Assert
			await expect( menu.locator( ':scope > button[data-element_type="e-menu-toggle"]' ) ).toHaveCount( 1 );
			await expect( menu.locator( ':scope > ul + button' ) ).toHaveCount( 1 );
			await expect( menu.locator( '[data-element_type="e-menu-toggle-closed"] svg' ) ).toHaveCount( 1 );
			await expect( menu.locator( '[data-element_type="e-menu-toggle-open"] svg' ) ).toHaveCount( 1 );
		} );

		test( 'The toggle and its containers are locked and hidden from the Elements panel', async () => {
			// Arrange
			const menuId = await addMenu();
			const menu = getMenuRoot( menuId );

			// Act
			const state = await editor.page.evaluate( ( ids ) => {
				const { elementor } = window as unknown as EditorWindow;

				return ids.map( ( { id, type } ) => {
					const container = elementor.getContainer( id ) as { model: { get: ( key: string ) => unknown } };
					const config = elementor.config.elements[ type ] as { show_in_panel: boolean };

					return { type, locked: container.model.get( 'isLocked' ), inPanel: config.show_in_panel };
				} );
			}, [
				{ id: await getChildId( menu, 'e-menu-toggle' ), type: 'e-menu-toggle' },
				{ id: await getChildId( menu, 'e-menu-toggle-closed' ), type: 'e-menu-toggle-closed' },
				{ id: await getChildId( menu, 'e-menu-toggle-open' ), type: 'e-menu-toggle-open' },
			] );

			// Assert
			for ( const { locked, inPanel } of state ) {
				expect( locked ).toBe( true );
				expect( inPanel ).toBe( false );
			}
		} );

		test( 'The collapsed menu settings appear open with their defaults', async () => {
			// Arrange
			const menuId = await addMenu();

			await editor.selectElement( menuId );
			await editor.waitForPanelToLoad();
			await editor.v4Panel.openTab( 'general' );

			// Assert - Menu Settings is open by default, with its Collapsed Menu group.
			await expect( editor.page.getByText( 'Menu Settings', { exact: true } ) ).toBeVisible();
			await expect( editor.page.getByRole( 'group', { name: 'Collapsed Menu' } ) ).toBeVisible();

			for ( const label of [ 'Collapse at', 'Submenu behavior', 'Menu position' ] ) {
				await expect( editor.page.locator( '[data-type="settings-field"]' ).filter( { hasText: label } ) ).toBeVisible();
			}

			const stored = await editor.page.evaluate( ( id ) => {
				const { elementor } = window as unknown as EditorWindow;
				const container = elementor.getContainer( id ) as { settings: { get: ( key: string ) => unknown } };

				return container.settings.get( 'collapse-breakpoint' );
			}, menuId );

			expect( stored ).toEqual( { $$type: 'string', value: 'tablet' } );
		} );

		test( 'At the collapse breakpoint the toggle shows and the items hide, above it the reverse', async () => {
			// Arrange
			const menuId = await addMenu();
			const menu = getMenuRoot( menuId );

			// Assert - desktop
			await expect( getToggle( menu ) ).toBeHidden();
			await expect( getItems( menu ) ).toBeVisible();

			// Act
			await editor.changeResponsiveView( 'tablet' );

			// Assert - tablet
			await expect( getToggle( menu ) ).toBeVisible();
			await expect( getItems( menu ) ).toBeHidden();
		} );

		test( 'Closed and Open states can be previewed from the Structure panel', async () => {
			// Arrange
			const menuId = await addMenu();
			const menu = getMenuRoot( menuId );
			const openContentId = await getChildId( menu, 'e-menu-toggle-open' );
			const closedContentId = await getChildId( menu, 'e-menu-toggle-closed' );

			await editor.changeResponsiveView( 'tablet' );
			await editor.openStructurePanel();
			await editor.expandStructureNode( menuId );
			await editor.expandAllStructureNodes();

			// Act - preview Open
			await editor.selectElementInStructurePanel( openContentId );

			// Assert
			await expect( menu ).toHaveAttribute( 'data-e-open', 'true' );
			await expect( getItems( menu ) ).toBeVisible();

			// Act - preview Closed
			await editor.selectElementInStructurePanel( closedContentId );

			// Assert
			await expect( menu ).not.toHaveAttribute( 'data-e-open', 'true' );
			await expect( getItems( menu ) ).toBeHidden();
		} );

		test( 'Both states stay editable in Structure while only one is visible on the canvas', async () => {
			// Arrange
			const menuId = await addMenu();

			await editor.openStructurePanel();
			await editor.expandStructureNode( menuId );
			await editor.expandAllStructureNodes();

			const titles = editor.getStructureTitles();

			// Assert
			await expect( titles.filter( { hasText: /^Menu toggle$/ } ) ).toHaveCount( 1 );
			await expect( titles.filter( { hasText: /^Toggle closed content$/ } ) ).toHaveCount( 1 );
			await expect( titles.filter( { hasText: /^Toggle open content$/ } ) ).toHaveCount( 1 );
		} );

		test( 'With the experiment off none of the menu types are registered', async () => {
			// Arrange
			await wpCli( 'wp elementor experiments deactivate e_nav_menu' );
			editor = await wpAdmin.openNewPage();

			// Act
			const registered = await editor.page.evaluate( () => {
				const { elements } = ( window as unknown as EditorWindow ).elementor.config;

				return [ 'e-menu', 'e-menu-items', 'e-menu-toggle', 'e-menu-toggle-closed', 'e-menu-toggle-open' ]
					.filter( ( type ) => Boolean( elements[ type ] ) );
			} );

			// Assert
			expect( registered ).toEqual( [] );
		} );
	} );

	test.describe( 'Frontend', () => {
		test( 'Toggle opens and closes the collapsed menu and updates aria-expanded and the label', async () => {
			// Arrange
			await addMenu();
			await viewFrontend();

			const nav = getNav();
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
			await addMenu();
			await viewFrontend();

			const nav = getNav();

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
			const menuId = await addMenu();

			await linkFirstItem( menuId );
			await viewFrontend();
			await editor.page.setViewportSize( TABLET );

			const nav = getNav();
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
			await addMenu();
			await viewFrontend();
			await editor.page.setViewportSize( TABLET );

			const nav = getNav();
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
			const menuId = await addMenu();

			await setMenuSettings( menuId, { 'collapsed-position': 'in-flow' } );
			await viewFrontend();
			await editor.page.setViewportSize( TABLET );

			const nav = getNav();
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
			await addMenu();
			await viewFrontend();
			await editor.page.setViewportSize( TABLET );
			await editor.page.evaluate( () => {
				document.documentElement.dir = 'rtl';
			} );

			const nav = getNav();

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
			const menuId = await addMenu();
			const itemsId = await getChildId( getMenuRoot( menuId ), 'e-menu-items' );

			await editor.applyElementSettings( itemsId, { _cssid: { $$type: 'string', value: 'my-items' } } );
			await viewFrontend();
			await editor.page.setViewportSize( TABLET );

			// Assert
			await expect( getItems( getNav() ) ).toHaveAttribute( 'id', 'my-items' );
			await expect( getToggle( getNav() ) ).toHaveAttribute( 'aria-controls', 'my-items' );
		} );

		test( 'The button keeps its accessible name when both toggle containers are emptied', async () => {
			// Arrange
			const menuId = await addMenu();
			const menu = getMenuRoot( menuId );

			for ( const type of [ 'e-menu-toggle-closed', 'e-menu-toggle-open' ] ) {
				const containerId = await getChildId( menu, type );

				await editor.page.evaluate( ( id ) => {
					const { $e, elementor } = window as unknown as EditorWindow;
					const parent = elementor.getContainer( id ) as { children: unknown[] };

					$e.run( 'document/elements/delete', { container: parent.children[ 0 ] } );
				}, containerId );
			}

			await viewFrontend();
			await editor.page.setViewportSize( TABLET );

			// Assert
			await expect( getToggle( getNav() ) ).toHaveAccessibleName( 'Open menu' );
		} );

		test( 'Two menus on one page toggle independently', async () => {
			// Arrange
			await addMenu();
			await editor.selectElement( await editor.addElement( { elType: 'e-div-block' }, 'document' ) );
			await editor.v4Panel.addAtomicElementFromPanel( 'e-menu' );
			await expect( editor.getPreviewFrame().locator( '[data-element_type="e-menu"]' ) ).toHaveCount( 2 );
			await viewFrontend();
			await editor.page.setViewportSize( TABLET );

			const first = getNav( 0 );
			const second = getNav( 1 );

			// Act
			await getToggle( first ).click();

			// Assert
			await expect( getItems( first ) ).toBeVisible();
			await expect( getItems( second ) ).toBeHidden();
			await expect( getItems( first ) ).not.toHaveAttribute( 'id', ( await getItems( second ).getAttribute( 'id' ) ) as string );
		} );

		test( 'The collapse follows the viewport, not a narrow container', async () => {
			// Arrange
			const menuId = await addMenu();
			const container = getMenuRoot( menuId ).locator( '..' );
			const containerId = await container.getAttribute( 'data-id' ) as string;

			await editor.applyElementSettings( containerId, {
				size: { $$type: 'size', value: { size: 300, unit: 'px' } },
			} );
			await viewFrontend();
			await editor.page.setViewportSize( DESKTOP );

			// Assert
			await expect( getToggle( getNav() ) ).toBeHidden();
			await expect( getItems( getNav() ) ).toBeVisible();
		} );

		test( 'A menu saved without a toggle keeps its links visible on small screens', async () => {
			// Arrange
			const menuId = await addMenu();
			const toggleId = await getChildId( getMenuRoot( menuId ), 'e-menu-toggle' );

			await editor.page.evaluate( ( id ) => {
				const { $e, elementor } = window as unknown as EditorWindow;
				const toggle = elementor.getContainer( id ) as { model: { set: ( key: string, value: boolean ) => void } };

				toggle.model.set( 'isLocked', false );
				$e.run( 'document/elements/delete', { container: toggle } );
			}, toggleId );

			await expect( getMenuRoot( menuId ).locator( '[data-element_type="e-menu-toggle"]' ) ).toHaveCount( 0 );

			// Act
			await viewFrontend();
			await editor.page.setViewportSize( TABLET );

			// Assert
			await expect( getNav().locator( 'button' ) ).toHaveCount( 0 );
			await expect( getItems( getNav() ) ).toBeVisible();
			await expect( getNav().locator( 'ul > li' ) ).toHaveText( [ 'Home', 'Services', 'About', 'Contact' ] );
		} );

		test( 'Without JavaScript the menu items stay visible and no toggle is shown', async ( { browser } ) => {
			// Arrange
			await addMenu();
			await viewFrontend();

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
			const menuId = await addMenu();

			await editor.publishPage();

			// Act
			await editor.page.reload();
			await editor.waitForPanelToLoad();

			// Assert
			await expect( getMenuRoot( menuId ).locator( '[data-element_type="e-menu-toggle"]' ) ).toHaveCount( 1 );
		} );
	} );

	test.describe( 'Items layout styling', () => {
		const createConstrainedTwelveItemMenu = async (): Promise<string> => {
			const menuId = await addMenu();
			const container = getMenuRoot( menuId ).locator( '..' );
			const containerId = await container.getAttribute( 'data-id' ) as string;

			await expect( container ).toHaveAttribute( 'data-element_type', 'e-flexbox' );

			await editor.selectElement( containerId );
			await editor.v4Panel.openTab( 'style' );
			await editor.v4Panel.style.openSection( 'Size' );
			await editor.v4Panel.style.setSizeSectionValue( SizeSectionLabel.WIDTH, CONSTRAINED_CONTAINER_WIDTH_PX, UNITS.px );

			await setMenuSettings( menuId, { 'collapse-breakpoint': 'none' } );

			await editor.selectElement( menuId );
			await editor.waitForPanelToLoad();
			await editor.v4Panel.openTab( 'general' );

			const menuItemsField = editor.page.locator( '[data-type="settings-field"]' ).filter( { hasText: 'Menu items' } );
			const addItemButton = menuItemsField.getByRole( 'button', { name: 'Add item' } );
			const editorEntries = getMenuRoot( menuId ).locator( '[data-element_type="e-menu-entry"]' );

			await expect( addItemButton ).toBeVisible();

			for ( let count = DEFAULT_MENU_ENTRY_COUNT; count < TWELVE_MENU_LABELS.length; count++ ) {
				await addItemButton.click();
				await expect( editorEntries ).toHaveCount( count + 1 );
			}

			const editorParagraphs = getMenuRoot( menuId ).locator( '[data-widget_type="e-paragraph.default"]' );

			await expect( editorParagraphs ).toHaveCount( TWELVE_MENU_LABELS.length );

			const paragraphIds = await editorParagraphs.evaluateAll(
				( nodes ) => nodes.map( ( node ) => node.getAttribute( 'data-id' ) as string ),
			);

			for ( const [ index, label ] of TWELVE_MENU_LABELS.entries() ) {
				await editor.applyElementSettings( paragraphIds[ index ] as string, {
					paragraph: { $$type: 'escaped-html', value: label },
				} );
			}

			return menuId;
		};

		const enableHorizontalScroll = async ( menuId: string ) => {
			await editor.selectElement( menuId );
			await editor.waitForPanelToLoad();
			await editor.v4Panel.openTab( 'general' );

			const horizontalScrollSwitch = editor.page.locator( '[data-type="settings-field"]' )
				.filter( { hasText: 'Horizontal scroll' } )
				.getByRole( 'checkbox' );

			await expect( horizontalScrollSwitch ).toBeVisible();
			await expect( horizontalScrollSwitch ).not.toBeChecked();
			await horizontalScrollSwitch.check();
			await expect( horizontalScrollSwitch ).toBeChecked();
			await expect( getMenuRoot( menuId ) ).toHaveAttribute( 'data-e-horizontal-scroll', 'true' );
		};

		const measureConstrainedMenuLayout = async ( frontendContainer: Locator ) => {
			return await frontendContainer.evaluate( ( containerEl ) => {
				const containerRect = containerEl.getBoundingClientRect();
				const itemsEl = containerEl.querySelector<HTMLElement>( 'nav.e-menu > ul' )!;
				const entryNodes = Array.from( containerEl.querySelectorAll<HTMLElement>( 'nav.e-menu > ul > li[data-element_type="e-menu-entry"]' ) );

				return {
					containerRect: {
						left: containerRect.left,
						right: containerRect.right,
						width: containerRect.width,
						scrollWidth: containerEl.scrollWidth,
						clientWidth: containerEl.clientWidth,
					},
					itemsRect: {
						scrollWidth: itemsEl.scrollWidth,
						clientWidth: itemsEl.clientWidth,
					},
					entries: entryNodes.map( ( el ) => {
						const rect = el.getBoundingClientRect();
						const style = window.getComputedStyle( el );

						return {
							flexShrink: style.flexShrink,
							maxWidth: style.maxWidth,
							scrollWidth: el.scrollWidth,
							clientWidth: el.clientWidth,
							left: rect.left,
							right: rect.right,
							top: rect.top,
							bottom: rect.bottom,
							width: rect.width,
						};
					} ),
				};
			} );
		};

		test( 'Author direction on the items container takes effect on desktop', async () => {
			// Arrange
			const menuId = await addMenu();

			// Act
			await styleItemsLayout( menuId, 'column' );
			await viewFrontend();
			await editor.page.setViewportSize( DESKTOP );

			// Assert
			await expect( getItems( getNav() ) ).toHaveCSS( 'flex-direction', 'column' );
		} );

		test( 'The collapsed menu stacks the items by default', async () => {
			// Arrange
			await addMenu();
			await viewFrontend();

			// Act
			await editor.page.setViewportSize( DESKTOP );

			await expect( getItems( getNav() ) ).toHaveCSS( 'flex-direction', 'row' );
			await expect( getItems( getNav() ) ).toHaveCSS( 'flex-wrap', 'wrap' );

			await editor.page.setViewportSize( TABLET );
			await getToggle( getNav() ).click();

			// Assert
			await expect( getItems( getNav() ) ).toHaveCSS( 'flex-direction', 'column' );
			await expect( getItems( getNav() ) ).toHaveCSS( 'flex-wrap', 'nowrap' );
		} );

		test( 'The collapsed menu opens on an opaque panel under the toggle', async () => {
			// Arrange
			await addMenu();
			await viewFrontend();

			// Act
			await editor.page.setViewportSize( DESKTOP );

			await expect( getItems( getNav() ) ).toHaveCSS( 'background-color', 'rgba(0, 0, 0, 0)' );
			await expect( getItems( getNav() ) ).toHaveCSS( 'margin-top', '0px' );

			await editor.page.setViewportSize( TABLET );
			await getToggle( getNav() ).click();

			// Assert
			await expect( getItems( getNav() ) ).toHaveCSS( 'background-color', 'rgb(255, 255, 255)' );
			await expect( getItems( getNav() ) ).toHaveCSS( 'margin-top', '16px' );
		} );

		test( 'Author background and margin on the items override the collapsed panel defaults', async () => {
			// Arrange
			const menuId = await addMenu();
			const itemsId = await getChildId( getMenuRoot( menuId ), 'e-menu-items' );

			// Act
			await editor.selectElement( itemsId );
			await editor.v4Panel.openTab( 'style' );
			await editor.v4Panel.style.openSection( 'Background' );
			await editor.v4Panel.style.setBackgroundColor( '#2B1D16' );
			await editor.v4Panel.style.closeSection( 'Background' );
			await editor.v4Panel.style.openSection( 'Spacing' );
			await editor.v4Panel.style.setSpacingSectionValue( 'Margin', 'Top', 4, UNITS.px );
			await viewFrontend();
			await editor.page.setViewportSize( TABLET );
			await getToggle( getNav() ).click();

			// Assert
			await expect( getItems( getNav() ) ).toHaveCSS( 'background-color', 'rgb(43, 29, 22)' );
			await expect( getItems( getNav() ) ).toHaveCSS( 'margin-top', '4px' );
		} );

		test( 'Author layout on the items overrides the collapsed default at the breakpoint', async () => {
			// Arrange
			const menuId = await addMenu();

			// Act
			await styleItemsLayout( menuId, 'row', 'tablet' );
			await viewFrontend();
			await editor.page.setViewportSize( TABLET );
			await getToggle( getNav() ).click();

			// Assert
			await expect( getItems( getNav() ) ).toHaveCSS( 'flex-direction', 'row' );
		} );

		test( 'Desktop row layout on the items still stacks as a column when collapsed', async () => {
			// Arrange
			const menuId = await addMenu();

			// Act
			await styleItemsLayout( menuId, 'row' );
			await viewFrontend();
			await editor.page.setViewportSize( TABLET );
			await getToggle( getNav() ).click();

			// Assert
			await expect( getItems( getNav() ) ).toHaveCSS( 'flex-direction', 'column' );
		} );

		test( 'Collapsed menu inside a flex parent shows full labels without clipping', async () => {
			// Arrange
			const flexboxId = await editor.v4Panel.addAtomicElementFromPanel( 'e-flexbox' );

			await editor.selectElement( flexboxId );
			const menuId = await addMenu();
			await expect( getMenuRoot( menuId ).locator( '..' ) ).toHaveAttribute( 'data-id', flexboxId );

			// Act
			await viewFrontend();
			await editor.page.setViewportSize( TABLET );

			const nav = getNav();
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
			const menuId = await addMenu();
			const itemsId = await getChildId( getMenuRoot( menuId ), 'e-menu-items' );

			// Act
			await editor.selectElement( itemsId );
			await editor.changeResponsiveView( 'tablet' );
			await editor.v4Panel.openTab( 'style' );
			await editor.v4Panel.style.openSection( 'Layout' );
			await editor.v4Panel.style.setLayoutSectionValue( DisplayValue.FLEX, { flexWrap: 'wrap-reverse' } );
			await editor.changeResponsiveView( 'desktop' );
			await viewFrontend();

			// Assert
			await editor.page.setViewportSize( DESKTOP );
			await expect( getItems( getNav() ) ).toHaveCSS( 'flex-wrap', 'wrap' );

			await editor.page.setViewportSize( TABLET );
			await expect( getItems( getNav() ) ).toHaveCSS( 'flex-wrap', 'wrap-reverse' );
		} );

		test( 'With Collapse set to None and 12 items in a constrained container, entries wrap without shrinking or overlapping', async () => {
			// Arrange
			await createConstrainedTwelveItemMenu();

			// Act
			await viewFrontend();
			await editor.page.setViewportSize( DESKTOP );

			const nav = getNav();
			const frontendContainer = nav.locator( '..' );
			const items = getItems( nav );
			const entries = items.locator( ':scope > li[data-element_type="e-menu-entry"]' );

			// Assert
			await expect( entries ).toHaveText( TWELVE_MENU_LABELS );
			await expect( items ).toHaveCSS( 'flex-wrap', 'wrap' );

			const layout = await measureConstrainedMenuLayout( frontendContainer );

			expect( Math.round( layout.containerRect.width ) ).toBe( CONSTRAINED_CONTAINER_WIDTH_PX );
			expect( layout.containerRect.scrollWidth ).toBeLessThanOrEqual( layout.containerRect.clientWidth + SUBPIXEL_TOLERANCE_PX );
			expect( layout.entries ).toHaveLength( TWELVE_MENU_LABELS.length );

			for ( const entry of layout.entries ) {
				expect( entry.flexShrink ).toBe( '0' );
				expect( entry.maxWidth ).toBe( '100%' );
				expect( entry.width ).toBeGreaterThan( 0 );
				expect( entry.scrollWidth ).toBeLessThanOrEqual( entry.clientWidth + SUBPIXEL_TOLERANCE_PX );
				expect( entry.left ).toBeGreaterThanOrEqual( layout.containerRect.left - SUBPIXEL_TOLERANCE_PX );
				expect( entry.right ).toBeLessThanOrEqual( layout.containerRect.right + SUBPIXEL_TOLERANCE_PX );
			}

			const distinctRowTops = new Set( layout.entries.map( ( entry ) => Math.round( entry.top ) ) );

			expect( distinctRowTops.size ).toBeGreaterThanOrEqual( MIN_WRAPPED_ROW_COUNT );

			for ( let i = 0; i < layout.entries.length; i++ ) {
				for ( let j = i + 1; j < layout.entries.length; j++ ) {
					const first = layout.entries[ i ]!;
					const second = layout.entries[ j ]!;
					const overlapsHorizontally = first.left < second.right - SUBPIXEL_TOLERANCE_PX && first.right > second.left + SUBPIXEL_TOLERANCE_PX;
					const overlapsVertically = first.top < second.bottom - SUBPIXEL_TOLERANCE_PX && first.bottom > second.top + SUBPIXEL_TOLERANCE_PX;

					expect( overlapsHorizontally && overlapsVertically ).toBe( false );
				}
			}
		} );

		test( 'With Horizontal Scroll enabled and 12 items in a constrained container, entries stay on a single horizontally scrollable row', async () => {
			// Arrange
			const menuId = await createConstrainedTwelveItemMenu();

			// Act
			await enableHorizontalScroll( menuId );
			await viewFrontend();
			await editor.page.setViewportSize( DESKTOP );

			const nav = getNav();
			const frontendContainer = nav.locator( '..' );
			const items = getItems( nav );
			const entries = items.locator( ':scope > li[data-element_type="e-menu-entry"]' );

			// Assert
			await expect( nav ).toHaveAttribute( 'data-e-horizontal-scroll', 'true' );
			await expect( entries ).toHaveText( TWELVE_MENU_LABELS );
			await expect( items ).toHaveCSS( 'flex-wrap', 'nowrap' );
			await expect( items ).toHaveCSS( 'overflow-x', 'auto' );

			const layout = await measureConstrainedMenuLayout( frontendContainer );

			expect( Math.round( layout.containerRect.width ) ).toBe( CONSTRAINED_CONTAINER_WIDTH_PX );
			expect( layout.containerRect.scrollWidth ).toBeLessThanOrEqual( layout.containerRect.clientWidth + SUBPIXEL_TOLERANCE_PX );
			expect( layout.itemsRect.scrollWidth ).toBeGreaterThan( layout.itemsRect.clientWidth );
			expect( layout.entries ).toHaveLength( TWELVE_MENU_LABELS.length );

			for ( const entry of layout.entries ) {
				expect( entry.flexShrink ).toBe( '0' );
				expect( entry.width ).toBeGreaterThan( 0 );
				expect( entry.scrollWidth ).toBeLessThanOrEqual( entry.clientWidth + SUBPIXEL_TOLERANCE_PX );
			}

			const distinctRowTops = new Set( layout.entries.map( ( entry ) => Math.round( entry.top ) ) );

			expect( distinctRowTops.size ).toBe( SINGLE_ROW_COUNT );

			for ( let i = 0; i < layout.entries.length - 1; i++ ) {
				const first = layout.entries[ i ]!;
				const second = layout.entries[ i + 1 ]!;

				expect( first.right ).toBeLessThanOrEqual( second.left + SUBPIXEL_TOLERANCE_PX );
			}
		} );

		test( 'With Horizontal Scroll enabled, the collapsed menu stacks vertically without horizontal scroll', async () => {
			// Arrange
			const menuId = await addMenu();

			await setMenuSettings( menuId, { 'collapsed-position': 'in-flow' } );
			await enableHorizontalScroll( menuId );
			await viewFrontend();

			const nav = getNav();
			const items = getItems( nav );

			// Act
			await editor.page.setViewportSize( DESKTOP );

			await expect( nav ).toHaveAttribute( 'data-e-horizontal-scroll', 'true' );
			await expect( items ).toHaveCSS( 'flex-wrap', 'nowrap' );
			await expect( items ).toHaveCSS( 'overflow-x', 'auto' );

			await editor.page.setViewportSize( TABLET );
			await getToggle( nav ).click();

			// Assert
			await expect( items ).toBeVisible();
			await expect( items ).toHaveCSS( 'flex-direction', 'column' );
			await expect( items ).toHaveCSS( 'flex-wrap', 'nowrap' );
			await expect( items ).toHaveCSS( 'overflow-x', 'visible' );

			const { scrollWidth, clientWidth } = await items.evaluate( ( el ) => ( {
				scrollWidth: el.scrollWidth,
				clientWidth: el.clientWidth,
			} ) );

			expect( scrollWidth ).toBeLessThanOrEqual( clientWidth + SUBPIXEL_TOLERANCE_PX );
		} );

		test( 'Deselecting the active direction unsets the author value', async () => {
			// Arrange
			const menuId = await addMenu();

			await styleItemsLayout( menuId, 'column' );

			// Act
			const directionControl = await editor.v4Panel.style.getControlByLabel( 'Layout', 'direction' );

			await directionControl.locator( 'button[value="column"]' ).click();
			await viewFrontend();
			await editor.page.setViewportSize( DESKTOP );

			// Assert
			await expect( getItems( getNav() ) ).toHaveCSS( 'flex-direction', 'row' );
		} );

		test( 'Current state styles apply only while the current class is present', async () => {
			// Arrange
			const menuId = await addMenu();
			const firstItemId = await getChildId( getMenuRoot( menuId ), 'e-menu-item' );
			const currentColor = 'rgb(255, 0, 0)';

			await editor.selectElement( firstItemId );
			await editor.v4Panel.openTab( 'style' );
			await editor.v4Panel.style.selectClassState( 'current' );
			await editor.v4Panel.style.openSection( 'Typography' );
			await editor.v4Panel.style.setFontColor( '#ff0000' );
			await viewFrontend();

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
			await viewFrontend();

			const item = getNav().locator( '[data-element_type="e-menu-item"]' ).first();

			// Assert
			await expect( item ).toHaveClass( /e--current/ );
			await expect( item ).toHaveCSS( 'color', currentColor );

			await item.evaluate( ( element ) => element.classList.remove( 'e--current' ) );

			await expect( item ).not.toHaveCSS( 'color', currentColor );
		} );
	} );

	test.describe( 'Collapsed panel sizing', () => {
		const LONG_LABEL = 'A very long menu label that keeps going and going and going and going and going and going and going and going and going';

		const addMenuInFlexParent = async (): Promise<string> => {
			const flexboxId = await editor.v4Panel.addAtomicElementFromPanel( 'e-flexbox' );

			await editor.selectElement( flexboxId );

			const menuId = await addMenu();

			await expect( getMenuRoot( menuId ).locator( '..' ) ).toHaveAttribute( 'data-id', flexboxId );

			return menuId;
		};

		const openCollapsedFrontend = async (): Promise<Locator> => {
			await viewFrontend();
			await editor.page.setViewportSize( TABLET );

			const nav = getNav();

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
			const itemsId = await getChildId( getMenuRoot( menuId ), 'e-menu-items' );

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

			await setMenuSettings( menuId, { 'collapsed-position': 'in-flow' } );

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
			await addMenu();
			await viewFrontend();
			await editor.page.setViewportSize( TABLET );
			await editor.page.evaluate( () => {
				document.documentElement.dir = 'rtl';
			} );

			const nav = getNav();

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
			const menuId = await addMenu();

			await setMenuSettings( menuId, { 'collapse-breakpoint': 'mobile' } );
			await viewFrontend();

			// Assert - above mobile the menu is not collapsed
			await editor.page.setViewportSize( TABLET );
			await expect( getToggle( getNav() ) ).toBeHidden();
			await expect( getItems( getNav() ) ).toHaveCSS( 'flex-direction', 'row' );

			// Assert - at mobile it stacks
			await editor.page.setViewportSize( MOBILE );
			await getToggle( getNav() ).click();
			await expect( getItems( getNav() ) ).toHaveCSS( 'flex-direction', 'column' );
		} );

		test( 'Author row at mobile wins over the collapsed column default at mobile', async () => {
			// Arrange
			const menuId = await addMenu();

			await setMenuSettings( menuId, { 'collapse-breakpoint': 'mobile' } );
			await styleItemsLayout( menuId, 'row', 'mobile' );
			await viewFrontend();

			// Act
			await editor.page.setViewportSize( MOBILE );
			await getToggle( getNav() ).click();

			// Assert
			await expect( getItems( getNav() ) ).toHaveCSS( 'flex-direction', 'row' );
		} );

		test( 'With no collapse the items keep their row layout and no toggle shows at mobile', async () => {
			// Arrange
			const menuId = await addMenu();

			await setMenuSettings( menuId, { 'collapse-breakpoint': 'none' } );
			await viewFrontend();

			// Act
			await editor.page.setViewportSize( MOBILE );

			// Assert
			await expect( getToggle( getNav() ) ).toBeHidden();
			await expect( getItems( getNav() ) ).toBeVisible();
			await expect( getItems( getNav() ) ).toHaveCSS( 'flex-direction', 'row' );
		} );

		test( 'An author column on desktop and an author row at tablet resolve per breakpoint', async () => {
			// Arrange
			const menuId = await addMenu();

			await styleItemsLayout( menuId, 'column' );
			await styleItemsLayout( menuId, 'row', 'tablet' );
			await viewFrontend();

			// Assert - desktop
			await editor.page.setViewportSize( DESKTOP );
			await expect( getItems( getNav() ) ).toHaveCSS( 'flex-direction', 'column' );

			// Assert - collapsed tablet
			await editor.page.setViewportSize( TABLET );
			await getToggle( getNav() ).click();
			await expect( getItems( getNav() ) ).toHaveCSS( 'flex-direction', 'row' );
		} );
	} );

	test.describe( 'Collapsed panel in the editor canvas', () => {
		const previewOpenState = async ( menuId: string ) => {
			const menu = getMenuRoot( menuId );
			const openContentId = await getChildId( menu, 'e-menu-toggle-open' );

			await editor.openStructurePanel();
			await editor.expandStructureNode( menuId );
			await editor.expandAllStructureNodes();
			await editor.selectElementInStructurePanel( openContentId );

			await expect( menu ).toHaveAttribute( 'data-e-open', 'true' );
			await expect( getItems( menu ) ).toBeVisible();
		};

		test( 'At tablet the open panel hugs its content and stacks by default', async () => {
			// Arrange
			const menuId = await addMenu();
			const menu = getMenuRoot( menuId );

			// Act
			await editor.changeResponsiveView( 'tablet' );
			await previewOpenState( menuId );

			// Assert
			const menuBox = ( await menu.boundingBox() )!;
			const itemsBox = ( await getItems( menu ).boundingBox() )!;

			expect( itemsBox.width ).toBeLessThan( menuBox.width / 2 );
			await expect( getItems( menu ) ).toHaveCSS( 'flex-direction', 'column' );
		} );

		test( 'A desktop row on the items still stacks at tablet while collapsed', async () => {
			// Arrange
			const menuId = await addMenu();
			const menu = getMenuRoot( menuId );

			await styleItemsLayout( menuId, 'row' );

			// Act
			await editor.changeResponsiveView( 'tablet' );
			await previewOpenState( menuId );

			// Assert
			await expect( getItems( menu ) ).toHaveCSS( 'flex-direction', 'column' );
		} );

		test( 'A tablet row set by the author wins over the collapsed default', async () => {
			// Arrange
			const menuId = await addMenu();
			const menu = getMenuRoot( menuId );

			await styleItemsLayout( menuId, 'row', 'tablet' );

			// Act
			await editor.changeResponsiveView( 'tablet' );
			await previewOpenState( menuId );

			// Assert
			await expect( getItems( menu ) ).toHaveCSS( 'flex-direction', 'row' );
		} );

		test( 'Switching between desktop and tablet views updates the layout without a reload', async () => {
			// Arrange
			const menuId = await addMenu();
			const menu = getMenuRoot( menuId );

			// Assert - desktop
			await expect( getItems( menu ) ).toHaveCSS( 'flex-direction', 'row' );

			// Act
			await editor.changeResponsiveView( 'tablet' );
			await previewOpenState( menuId );

			// Assert - tablet
			await expect( getItems( menu ) ).toHaveCSS( 'flex-direction', 'column' );

			// Act
			await editor.changeResponsiveView( 'desktop' );

			// Assert - desktop again
			await expect( getItems( menu ) ).toBeVisible();
			await expect( getItems( menu ) ).toHaveCSS( 'flex-direction', 'row' );
		} );
	} );
} );
