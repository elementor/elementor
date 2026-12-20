import { expect, type Browser, type BrowserContext, type Locator, type TestInfo } from '@playwright/test';
import { parallelTest as test } from '../../../parallelTest';
import ApiRequests from '../../../assets/api-requests';
import Breakpoints from '../../../assets/breakpoints';
import WpAdminPage from '../../../pages/wp-admin-page';
import EditorPage from '../../../pages/editor-page';
import { wpCli } from '../../../assets/wp-cli';
import { DisplayValue } from '../../../pages/atomic-elements-panel/style-tab';

type EditorWindow = {
	elementor: {
		getContainer: ( id: string ) => unknown;
	};
};

type Viewport = { width: number; height: number };

const ALL_OPTIONS = [
	'Mobile Portrait',
	'Mobile Landscape',
	'Tablet Portrait',
	'Tablet Landscape',
	'Laptop',
	'Desktop',
	'Widescreen',
	'None',
];

const DEFAULT_OPTIONS = [ 'Mobile Portrait', 'Tablet Portrait', 'Desktop', 'None' ];

const MOBILE: Viewport = { width: 400, height: 800 };
const TABLET: Viewport = { width: 900, height: 800 };
const LAPTOP: Viewport = { width: 1300, height: 800 };
const DESKTOP: Viewport = { width: 1800, height: 800 };
const WIDESCREEN: Viewport = { width: 2600, height: 900 };

const SHOT_WIDTH = 700;
const SHOT_HEIGHT = 220;
const SHOT_TOP_OFFSET = 8;

test.describe( 'Atomic Menu collapse breakpoint follows the site breakpoints @atomic-widgets', () => {
	let editor: EditorPage;
	let wpAdmin: WpAdminPage;
	let context: BrowserContext;
	let breakpoints: Breakpoints;
	let postId: string;

	const getMenuRoot = ( menuId: string ): Locator => {
		return editor.getPreviewFrame().locator( editor.getWidgetSelector( menuId ) );
	};

	const getToggle = ( nav: Locator ): Locator => nav.locator( ':scope > button[type="button"]' );
	const getItems = ( nav: Locator ): Locator => nav.locator( ':scope > ul' );

	const addMenu = async (): Promise<string> => {
		const menuId = await editor.v4Panel.addAtomicElementFromPanel( 'e-menu' );

		await expect( getMenuRoot( menuId ) ).toHaveJSProperty( 'tagName', 'NAV' );

		postId = new URL( editor.page.url() ).searchParams.get( 'post' ) as string;

		return menuId;
	};

	const setCollapseBreakpoint = async ( menuId: string, value: string ) => {
		await editor.applyElementSettings( menuId, { 'collapse-breakpoint': { $$type: 'string', value } } );
	};

	const getStoredCollapseBreakpoint = async ( menuId: string ) => {
		return await editor.page.evaluate( ( id ) => {
			const { elementor } = window as unknown as EditorWindow;
			const container = elementor.getContainer( id ) as { settings: { get: ( key: string ) => unknown } };

			return container.settings.get( 'collapse-breakpoint' );
		}, menuId );
	};

	const getCollapseField = async ( menuId: string ): Promise<Locator> => {
		await editor.selectElement( menuId );
		await editor.waitForPanelToLoad();
		await editor.v4Panel.openTab( 'general' );

		const field = editor.page.locator( '[data-type="settings-field"]' ).filter( { hasText: 'Collapse at' } );

		if ( ! await field.isVisible() ) {
			await editor.page.getByText( 'Menu Settings', { exact: true } ).click();
		}

		await expect( field ).toBeVisible();

		return field;
	};

	const getControlOptions = async ( field: Locator ): Promise<string[]> => {
		await field.getByRole( 'combobox' ).click();

		const options = editor.page.getByRole( 'option' );

		await expect( options.first() ).toBeVisible();

		const names = ( await options.allTextContents() ).map( ( name ) => name.trim() );

		await editor.page.keyboard.press( 'Escape' );

		return names;
	};

	const openEditor = async () => {
		await editor.page.goto( `/wp-admin/post.php?post=${ postId }&action=elementor` );
		await editor.page.waitForSelector( '#elementor-editor-wrapper' );
		await editor.getPreviewFrame().locator( 'body' ).waitFor();
	};

	const addSiteBreakpoints = async () => {
		await openEditor();
		await breakpoints.addAllBreakpoints( editor, postId );
	};

	const removeSiteBreakpoints = async () => {
		await openEditor();
		await breakpoints.resetBreakpoints( editor );
	};

	const publishMenuPage = async () => {
		await editor.publishPage();
	};

	const openFrontend = async ( viewport: Viewport ): Promise<Locator> => {
		await editor.page.setViewportSize( viewport );
		await editor.page.goto( `/?p=${ postId }` );
		await editor.waitForFrontendFonts();

		const nav = editor.page.locator( 'nav.e-menu' ).first();

		await expect( nav ).toBeVisible();

		return nav;
	};

	const expectFrontendShot = async ( nav: Locator, viewport: Viewport, name: string ) => {
		const box = await nav.boundingBox();

		await expect( editor.page ).toHaveScreenshot( name, {
			clip: {
				x: 0,
				y: Math.max( 0, ( box?.y ?? 0 ) - SHOT_TOP_OFFSET ),
				width: Math.min( viewport.width, SHOT_WIDTH ),
				height: SHOT_HEIGHT,
			},
		} );
	};

	const expectCollapsed = async ( nav: Locator, collapsed: boolean ) => {
		await expect( getToggle( nav ) ).toBeVisible( { visible: collapsed } );
		await expect( getItems( nav ) ).toBeVisible( { visible: ! collapsed } );
	};

	const checkFrontend = async ( viewport: Viewport, collapsed: boolean, expectedKey: string, shotName?: string ) => {
		const nav = await openFrontend( viewport );

		await expect( nav ).toHaveAttribute( 'data-e-collapse', expectedKey );
		await expectCollapsed( nav, collapsed );

		if ( shotName ) {
			await expectFrontendShot( nav, viewport, shotName );
		}
	};

	const resetSiteBreakpoints = async ( browser: Browser, apiRequests: ApiRequests, testInfo: TestInfo ) => {
		const resetContext = await browser.newContext();
		const resetPage = await resetContext.newPage();
		const resetAdmin = new WpAdminPage( resetPage, testInfo, apiRequests );
		const resetEditor = await resetAdmin.openNewPage();

		await new Breakpoints( resetPage ).resetBreakpoints( resetEditor );
		await resetContext.close();
	};

	test.beforeEach( async ( { browser, apiRequests }, testInfo ) => {
		await wpCli( 'wp elementor experiments activate e_atomic_elements,e_nav_menu,additional_custom_breakpoints' );
		await resetSiteBreakpoints( browser, apiRequests, testInfo );

		context = await browser.newContext();
		const page = await context.newPage();

		wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		breakpoints = new Breakpoints( page );
		editor = await wpAdmin.openNewPage();
	} );

	test.afterEach( async () => {
		await wpAdmin.resetExperiments();
		await context.close();
	} );

	test.afterAll( async ( { browser, apiRequests }, testInfo ) => {
		await resetSiteBreakpoints( browser, apiRequests, testInfo );
	} );

	test.describe( 'Editor control', () => {
		test( 'Without extra breakpoints the control offers Mobile, Tablet, Desktop and None', async () => {
			// Arrange
			const menuId = await addMenu();
			const field = await getCollapseField( menuId );

			// Assert
			expect( await getControlOptions( field ) ).toEqual( DEFAULT_OPTIONS );
		} );

		test( 'With every breakpoint active the control offers all of them, Desktop, Widescreen and None, in order', async () => {
			// Arrange
			await breakpoints.addAllBreakpoints( editor );

			const menuId = await addMenu();
			const field = await getCollapseField( menuId );

			// Assert
			expect( await getControlOptions( field ) ).toEqual( ALL_OPTIONS );
		} );

		test( 'Choosing Desktop in the control stores it and collapses the menu on the canvas', async () => {
			// Arrange
			const menuId = await addMenu();
			const menu = getMenuRoot( menuId );
			const field = await getCollapseField( menuId );

			// Act
			await field.getByRole( 'combobox' ).click();
			await editor.page.getByRole( 'option', { name: 'Desktop', exact: true } ).click();

			// Assert
			expect( await getStoredCollapseBreakpoint( menuId ) ).toEqual( { $$type: 'string', value: 'desktop' } );
			await expect( menu ).toHaveAttribute( 'data-e-collapse', 'desktop' );
			await expectCollapsed( menu, true );
		} );

		test( 'A menu saved at a removed breakpoint shows the next smaller option in the control and keeps the stored value', async () => {
			// Arrange
			await breakpoints.addAllBreakpoints( editor );

			const menuId = await addMenu();

			await setCollapseBreakpoint( menuId, 'laptop' );
			await publishMenuPage();

			// Act
			await removeSiteBreakpoints();
			await openEditor();

			// Assert
			expect( await getStoredCollapseBreakpoint( menuId ) ).toEqual( { $$type: 'string', value: 'laptop' } );
			await expect( getMenuRoot( menuId ) ).toHaveAttribute( 'data-e-collapse', 'tablet' );

			const field = await getCollapseField( menuId );

			await expect( field.getByRole( 'combobox' ) ).toHaveText( 'Tablet Portrait' );
			expect( await getControlOptions( field ) ).toEqual( DEFAULT_OPTIONS );
		} );
	} );

	test.describe( 'Frontend', () => {
		test( 'Desktop collapses the menu at every width', async () => {
			// Arrange
			const menuId = await addMenu();

			await setCollapseBreakpoint( menuId, 'desktop' );
			await publishMenuPage();

			// Assert
			await checkFrontend( DESKTOP, true, 'desktop', 'frontend-desktop-collapsed-wide.png' );

			const nav = editor.page.locator( 'nav.e-menu' ).first();

			await getToggle( nav ).click();
			await expect( getItems( nav ) ).toBeVisible();
			await expectFrontendShot( nav, DESKTOP, 'frontend-desktop-collapsed-wide-open.png' );

			await checkFrontend( MOBILE, true, 'desktop' );
		} );

		test( 'None never collapses the menu', async () => {
			// Arrange
			const menuId = await addMenu();

			await setCollapseBreakpoint( menuId, 'none' );
			await publishMenuPage();

			// Assert
			await checkFrontend( MOBILE, false, 'none', 'frontend-none-expanded-mobile.png' );
		} );

		test( 'The default Tablet collapse applies at Tablet and not above it', async () => {
			// Arrange
			await addMenu();
			await publishMenuPage();

			// Assert
			await checkFrontend( TABLET, true, 'tablet' );
			await checkFrontend( LAPTOP, false, 'tablet' );
		} );

		test( 'With Widescreen active, Desktop collapses below it and Widescreen collapses at every width', async () => {
			// Arrange
			await breakpoints.addAllBreakpoints( editor );

			const menuId = await addMenu();

			await setCollapseBreakpoint( menuId, 'desktop' );
			await publishMenuPage();

			// Assert - Desktop
			await checkFrontend( DESKTOP, true, 'desktop' );
			await checkFrontend( WIDESCREEN, false, 'desktop' );

			// Act
			await openEditor();
			await setCollapseBreakpoint( menuId, 'widescreen' );
			await publishMenuPage();

			// Assert - Widescreen
			await checkFrontend( WIDESCREEN, true, 'widescreen' );
		} );
	} );

	test.describe( 'Items layout with Widescreen active', () => {
		const setItemsDirectionAt = async ( menuId: string, breakpoint: 'widescreen' | 'desktop', direction: 'row' | 'column' ) => {
			const itemsId = await getMenuRoot( menuId )
				.locator( '[data-element_type="e-menu-items"]' ).first().getAttribute( 'data-id' ) as string;

			await editor.selectElement( itemsId );
			await editor.changeResponsiveView( breakpoint );
			await editor.v4Panel.openTab( 'style' );
			await editor.v4Panel.style.openSection( 'Layout' );
			await editor.v4Panel.style.setLayoutSectionValue( DisplayValue.FLEX, { flexDirection: direction } );
			await editor.changeResponsiveView( 'desktop' );
		};

		test( 'Collapsing at Widescreen stacks the open panel at Widescreen', async () => {
			// Arrange
			await breakpoints.addAllBreakpoints( editor );

			const menuId = await addMenu();

			await setCollapseBreakpoint( menuId, 'widescreen' );
			await publishMenuPage();

			// Act
			const nav = await openFrontend( WIDESCREEN );

			await getToggle( nav ).click();

			// Assert
			await expect( getItems( nav ) ).toHaveCSS( 'flex-direction', 'column' );
		} );

		test( 'Collapsing at Desktop stacks below Widescreen and leaves the row layout at Widescreen', async () => {
			// Arrange
			await breakpoints.addAllBreakpoints( editor );

			const menuId = await addMenu();

			await setCollapseBreakpoint( menuId, 'desktop' );
			await publishMenuPage();

			// Act - below Widescreen
			const collapsedNav = await openFrontend( DESKTOP );

			await getToggle( collapsedNav ).click();

			// Assert
			await expect( getItems( collapsedNav ) ).toHaveCSS( 'flex-direction', 'column' );

			// Act - at Widescreen
			const wideNav = await openFrontend( WIDESCREEN );

			// Assert
			await expect( getToggle( wideNav ) ).toBeHidden();
			await expect( getItems( wideNav ) ).toHaveCSS( 'flex-direction', 'row' );
		} );

		test( 'An author row at Widescreen wins over the collapsed default when collapsing at Widescreen', async () => {
			// Arrange
			await breakpoints.addAllBreakpoints( editor );

			const menuId = await addMenu();

			await setItemsDirectionAt( menuId, 'widescreen', 'row' );
			await setCollapseBreakpoint( menuId, 'widescreen' );
			await publishMenuPage();

			// Act
			const nav = await openFrontend( WIDESCREEN );

			await getToggle( nav ).click();

			// Assert
			await expect( getItems( nav ) ).toHaveCSS( 'flex-direction', 'row' );
		} );

		test( 'An author row on desktop still stacks when collapsing at Desktop below Widescreen', async () => {
			// Arrange
			await breakpoints.addAllBreakpoints( editor );

			const menuId = await addMenu();

			await setItemsDirectionAt( menuId, 'desktop', 'row' );
			await setCollapseBreakpoint( menuId, 'desktop' );
			await publishMenuPage();

			// Act
			const nav = await openFrontend( DESKTOP );

			await getToggle( nav ).click();

			// Assert
			await expect( getItems( nav ) ).toHaveCSS( 'flex-direction', 'column' );
		} );
	} );

	test.describe( 'Adding, removing and re-adding site breakpoints with a menu in place', () => {
		test( 'A menu saved at Laptop collapses at Laptop, falls to Tablet when Laptop is removed and returns to Laptop when it is added back', async () => {
			// Arrange
			await breakpoints.addAllBreakpoints( editor );

			const menuId = await addMenu();

			await setCollapseBreakpoint( menuId, 'laptop' );
			await publishMenuPage();

			// Assert - Laptop active
			await checkFrontend( LAPTOP, true, 'laptop' );
			await checkFrontend( DESKTOP, false, 'laptop', 'frontend-laptop-active-expanded-wide.png' );

			// Act - remove the breakpoints
			await removeSiteBreakpoints();

			// Assert - falls to Tablet
			await checkFrontend( LAPTOP, false, 'tablet' );
			await checkFrontend( TABLET, true, 'tablet' );

			// Act - add them back, without touching the menu
			await addSiteBreakpoints();

			// Assert - Laptop again
			await checkFrontend( LAPTOP, true, 'laptop' );
			await checkFrontend( DESKTOP, false, 'laptop' );
		} );

		test( 'A menu saved at Widescreen falls to Desktop when Widescreen is removed and returns when it is added back', async () => {
			// Arrange
			await breakpoints.addAllBreakpoints( editor );

			const menuId = await addMenu();

			await setCollapseBreakpoint( menuId, 'widescreen' );
			await publishMenuPage();

			// Assert - Widescreen active
			await checkFrontend( WIDESCREEN, true, 'widescreen' );

			// Act - remove the breakpoints
			await removeSiteBreakpoints();

			// Assert - Desktop collapses at every width
			await checkFrontend( WIDESCREEN, true, 'desktop' );

			// Act - add them back, without touching the menu
			await addSiteBreakpoints();

			// Assert - Widescreen again
			await checkFrontend( WIDESCREEN, true, 'widescreen' );
			await checkFrontend( DESKTOP, true, 'widescreen' );
		} );

		test( 'A menu saved at Desktop switches between collapsing below Widescreen and at every width as Widescreen is added and removed', async () => {
			// Arrange
			const menuId = await addMenu();

			await setCollapseBreakpoint( menuId, 'desktop' );
			await publishMenuPage();

			// Assert - no Widescreen, collapsed at every width
			await checkFrontend( WIDESCREEN, true, 'desktop' );

			// Act - add Widescreen
			await addSiteBreakpoints();

			// Assert - Desktop stops below Widescreen
			await checkFrontend( WIDESCREEN, false, 'desktop' );

			// Act - remove again
			await removeSiteBreakpoints();

			// Assert - collapsed at every width again
			await checkFrontend( WIDESCREEN, true, 'desktop' );
		} );
	} );
} );
