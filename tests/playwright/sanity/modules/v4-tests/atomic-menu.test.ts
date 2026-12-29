import { expect, type BrowserContext, type Locator } from '@playwright/test';
import { parallelTest as test } from '../../../parallelTest';
import WpAdminPage from '../../../pages/wp-admin-page';
import EditorPage from '../../../pages/editor-page';
import { wpCli } from '../../../assets/wp-cli';

type EditorWindow = { $e: { run: ( cmd: string, args?: unknown ) => void }, elementor: { getContainer: ( id: string ) => unknown } };

test.describe( 'Atomic Menu @atomic-widgets', () => {
	let editor: EditorPage;
	let wpAdmin: WpAdminPage;
	let context: BrowserContext;

	const menuType = 'e-menu';
	const entryType = 'e-menu-entry';
	const menuItemsLabel = 'Menu items';

	const getMenuRoot = ( menuId: string ): Locator => {
		return editor.getPreviewFrame().locator( editor.getWidgetSelector( menuId ) );
	};

	const getEntries = ( root: Locator ): Locator => {
		return root.locator( `[data-element_type="${ entryType }"]` );
	};

	const openMenuItemsControl = async (): Promise<Locator> => {
		await editor.v4Panel.openTab( 'general' );

		const field = editor.page.locator( '[data-type="settings-field"]' )
			.filter( { hasText: menuItemsLabel } );

		await expect( field ).toBeVisible();

		return field;
	};

	const addMenu = async (): Promise<string> => {
		const menuId = await editor.v4Panel.addAtomicElementFromPanel( menuType );

		await expect( getMenuRoot( menuId ).locator( '..' ) ).toHaveAttribute( 'data-element_type', 'e-flexbox' );

		await editor.selectElement( menuId );
		await editor.waitForPanelToLoad();

		return menuId;
	};

	const urlPlaceholder = 'Type or paste your URL';

	const getRows = ( field: Locator ): Locator => field.locator( 'ul.MuiList-root > li' );

	const openRowPopover = async ( field: Locator, index: number ): Promise<Locator> => {
		await getRows( field ).nth( index ).getByLabel( 'Open item' ).click();

		const popover = editor.page.locator( '.MuiPopover-paper' ).last();

		await expect( popover.getByText( 'Item name' ) ).toBeVisible();

		return popover;
	};

	const closePopover = async () => {
		await editor.page.keyboard.press( 'Escape' );
		await expect( editor.page.locator( '.MuiPopover-paper' ) ).toHaveCount( 0 );
	};

	const getNewTabSwitch = ( scope: Locator ): Locator => {
		return scope.locator( '.MuiSwitch-switchBase input[type="checkbox"]:not([aria-label="Enable submenu"])' ).first();
	};

	const getEntryIds = async ( menu: Locator ): Promise<string[]> => {
		return menu.locator( `[data-element_type="${ entryType }"]` ).evaluateAll(
			( nodes ) => nodes.map( ( node ) => node.getAttribute( 'data-id' ) as string ),
		);
	};

	const getItemIdOf = async ( menu: Locator, entryId: string ): Promise<string> => {
		return await menu.locator( `[data-id="${ entryId }"] [data-element_type="e-menu-item"]` )
			.first().getAttribute( 'data-id' ) as string;
	};

	const getStructureRow = ( elementId: string ): Locator => {
		return editor.page.locator( `#elementor-navigator .elementor-navigator__element[data-id="${ elementId }"]` );
	};

	const getRowLabels = async ( field: Locator ): Promise<string[]> => {
		return ( await getRows( field ).allTextContents() ).map( ( text ) => text.trim() );
	};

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

	test( 'Default menu renders four entries as a nav landmark', async () => {
		// Arrange
		const menuId = await addMenu();
		const menu = getMenuRoot( menuId );

		// Assert
		await expect( menu ).toHaveJSProperty( 'tagName', 'NAV' );
		await expect( menu ).toHaveAttribute( 'aria-label', 'Menu' );
		await expect( getEntries( menu ) ).toHaveCount( 4 );
		await expect( getEntries( menu ) ).toHaveText( [ 'Home', 'Services', 'About', 'Contact' ] );
		await expect( menu ).toHaveScreenshot( 'menu-default-canvas.png' );
	} );

	test( 'Menu items repeater lists the default entries', async () => {
		// Arrange
		await addMenu();

		// Act
		const field = await openMenuItemsControl();

		// Assert
		await expect( field.locator( 'ul.MuiList-root > li' ) ).toHaveCount( 4 );
		await expect( field.locator( 'ul.MuiList-root' ) ).toHaveScreenshot( 'menu-items-repeater-default.png' );
	} );

	test( 'Add item via the repeater appends an entry to the canvas', async () => {
		// Arrange
		const menuId = await addMenu();
		const menu = getMenuRoot( menuId );
		const field = await openMenuItemsControl();

		// Act
		await field.getByRole( 'button', { name: 'Add item' } ).click();

		// Assert
		await expect( getEntries( menu ) ).toHaveCount( 5 );
		await expect( getEntries( menu ).last() ).toHaveText( 'Menu item' );
		await expect( field.locator( 'ul.MuiList-root > li' ) ).toHaveCount( 5 );
		await expect( menu ).toHaveScreenshot( 'menu-after-add-canvas.png' );
		await expect( field.locator( 'ul.MuiList-root' ) ).toHaveScreenshot( 'menu-items-repeater-after-add.png' );
	} );

	test( 'Remove item via the repeater removes the entry from the canvas', async () => {
		// Arrange
		const menuId = await addMenu();
		const menu = getMenuRoot( menuId );
		const field = await openMenuItemsControl();

		// Act
		const secondItem = field.locator( 'ul.MuiList-root > li' ).nth( 1 );

		await secondItem.hover();
		await secondItem.getByRole( 'button', { name: 'Remove' } ).click();

		// Assert
		await expect( getEntries( menu ) ).toHaveText( [ 'Home', 'About', 'Contact' ] );
		await expect( menu ).toHaveScreenshot( 'menu-after-remove-canvas.png' );
	} );

	test( 'Duplicate item via the repeater adds a copy after the original', async () => {
		// Arrange
		const menuId = await addMenu();
		const menu = getMenuRoot( menuId );
		const field = await openMenuItemsControl();

		// Act
		const firstItem = field.locator( 'ul.MuiList-root > li' ).first();

		await firstItem.hover();
		await firstItem.getByRole( 'button', { name: 'Duplicate' } ).click();

		// Assert
		await expect( getEntries( menu ) ).toHaveText( [ 'Home', 'Home', 'Services', 'About', 'Contact' ] );
		await expect( menu ).toHaveScreenshot( 'menu-after-duplicate-canvas.png' );
	} );

	test( 'Renaming an entry in the repeater updates the repeater label', async () => {
		// Arrange
		await addMenu();
		const field = await openMenuItemsControl();
		const firstItem = field.locator( 'ul.MuiList-root > li' ).first();

		// Act
		await firstItem.getByLabel( 'Open item' ).click();
		await editor.page.locator( '.MuiPopover-paper input[type="text"]' ).fill( 'Start' );

		// Assert
		await expect( firstItem ).toContainText( 'Start' );
	} );

	test( 'Row popover sets the entry link and renders an anchor on the canvas', async () => {
		// Arrange
		const menuId = await addMenu();
		const menu = getMenuRoot( menuId );
		const field = await openMenuItemsControl();
		const firstItem = field.locator( 'ul.MuiList-root > li' ).first();

		// Act
		await firstItem.getByLabel( 'Open item' ).click();

		const popover = editor.page.locator( '.MuiPopover-paper' );

		await expect( popover.getByText( 'Item name' ) ).toBeVisible();
		await popover.locator( '[aria-label="Toggle link"]' ).click( { timeout: 30000 } );

		await popover.getByPlaceholder( 'Type or paste your URL' ).fill( 'https://example.com/home' );

		// Assert
		await expect( menu.locator( 'a[href="https://example.com/home"]' ) ).toHaveCount( 1 );
		await expect( getEntries( menu ) ).toHaveText( [ 'Home', 'Services', 'About', 'Contact' ] );
	} );

	test( 'The last remaining entry cannot be removed', async () => {
		// Arrange
		const menuId = await addMenu();
		const menu = getMenuRoot( menuId );
		const field = await openMenuItemsControl();

		// Act
		for ( let remaining = 4; remaining > 1; remaining-- ) {
			const item = field.locator( 'ul.MuiList-root > li' ).first();

			await item.hover();
			await item.getByRole( 'button', { name: 'Remove' } ).click();
			await expect( getEntries( menu ) ).toHaveCount( remaining - 1 );
		}

		// Assert
		const lastItem = field.locator( 'ul.MuiList-root > li' ).first();

		await lastItem.hover();
		await expect( lastItem.getByRole( 'button', { name: 'Remove' } ) ).toHaveCount( 0 );
		await expect( getEntries( menu ) ).toHaveText( [ 'Contact' ] );
	} );

	test( 'Entry link flow: rename, link, new tab and URL stay in sync between the repeater and the Menu Item', async () => {
		// Arrange
		const menuId = await addMenu();
		const menu = getMenuRoot( menuId );
		const [ firstEntryId ] = await getEntryIds( menu );
		const firstItemId = await getItemIdOf( menu, firstEntryId );
		let field = await openMenuItemsControl();

		// Act - rename from the repeater
		let popover = await openRowPopover( field, 0 );

		await popover.getByLabel( 'Item name' ).fill( 'Start' );
		await closePopover();
		await editor.openStructurePanel();
		await editor.expandStructureNode( menuId );
		await editor.expandAllStructureNodes();

		// Assert - Structure shows it, the canvas text is untouched
		await expect( getStructureRow( firstEntryId ).locator( '.elementor-navigator__element__title__text' ).first() )
			.toHaveText( 'Start' );
		await expect( getEntries( menu ).first() ).toHaveText( 'Home' );

		// Act - rename from Structure
		await getStructureRow( firstEntryId ).locator( '.elementor-navigator__element__title__text' ).first().dblclick();
		await editor.page.keyboard.press( 'Control+A' );
		await editor.page.keyboard.type( 'Begin' );
		await editor.page.keyboard.press( 'Enter' );
		await editor.selectElement( menuId );
		await editor.waitForPanelToLoad();
		field = await openMenuItemsControl();

		// Assert - the repeater shows it, the canvas text is untouched
		await expect( getRows( field ).first() ).toContainText( 'Begin' );
		await expect( getEntries( menu ).first() ).toHaveText( 'Home' );

		// Act - link and new tab from the repeater
		popover = await openRowPopover( field, 0 );
		await popover.locator( '[aria-label="Toggle link"]' ).click();
		await popover.getByPlaceholder( urlPlaceholder ).fill( 'https://example.com/first' );
		await getNewTabSwitch( popover ).check();
		await closePopover();

		// Assert - the Menu Item panel matches
		await editor.selectElementInStructurePanel( firstItemId );
		await editor.waitForPanelToLoad();
		await editor.v4Panel.openTab( 'general' );

		await expect( editor.page.getByPlaceholder( urlPlaceholder ) ).toHaveValue( 'https://example.com/first' );
		await expect( getNewTabSwitch( editor.page.locator( '#elementor-panel' ) ) ).toBeChecked();
		await expect( menu.locator( '[data-id="' + firstItemId + '"]' ) ).toHaveAttribute( 'target', '_blank' );

		// Act - switch the new tab off on the item itself
		await getNewTabSwitch( editor.page.locator( '#elementor-panel' ) ).uncheck();

		// Assert - the repeater matches
		await editor.selectElement( menuId );
		await editor.waitForPanelToLoad();
		field = await openMenuItemsControl();
		popover = await openRowPopover( field, 0 );

		await expect( getNewTabSwitch( popover ) ).not.toBeChecked();
		await expect( popover.getByPlaceholder( urlPlaceholder ) ).toHaveValue( 'https://example.com/first' );
		await closePopover();

		// Act - pick a page from the query results on the item itself
		await editor.selectElementInStructurePanel( firstItemId );
		await editor.waitForPanelToLoad();
		await editor.v4Panel.openTab( 'general' );

		const itemUrlInput = editor.page.getByPlaceholder( urlPlaceholder );

		await itemUrlInput.fill( 'Sample' );
		await editor.page.getByRole( 'option' ).first().click();

		const selectedValue = await itemUrlInput.inputValue();

		expect( selectedValue ).not.toBe( 'https://example.com/first' );

		// Assert - the repeater shows the same selection
		await editor.selectElement( menuId );
		await editor.waitForPanelToLoad();
		field = await openMenuItemsControl();
		popover = await openRowPopover( field, 0 );

		await expect( popover.getByPlaceholder( urlPlaceholder ) ).toHaveValue( selectedValue );

		// Act - change the link in the repeater and switch the new tab back on
		await popover.locator( '.MuiInputAdornment-positionEnd button' ).click();
		await popover.getByPlaceholder( urlPlaceholder ).fill( 'https://example.com/final' );
		await getNewTabSwitch( popover ).check();
		await closePopover();

		// Assert - frontend
		await editor.publishAndViewPage();
		await editor.waitForFrontendFonts();

		const anchor = editor.page.locator( 'nav.e-menu a' );

		await expect( anchor ).toHaveCount( 1 );
		await expect( anchor ).toHaveAttribute( 'href', 'https://example.com/final' );
		await expect( anchor ).toHaveAttribute( 'target', '_blank' );
	} );

	test( 'Order and empty flow: reorder from the repeater, emptied items are skipped on the frontend', async () => {
		// Arrange
		const menuId = await addMenu();
		const menu = getMenuRoot( menuId );
		const initialIds = await getEntryIds( menu );
		const field = await openMenuItemsControl();

		await editor.openStructurePanel();
		await editor.expandStructureNode( menuId );
		await editor.expandAllStructureNodes();

		// Act - empty one item and undo, then empty it again
		const emptiedEntryId = initialIds[ 1 ];
		const emptiedParagraphId = await menu.locator( `[data-id="${ emptiedEntryId }"] [data-element_type="widget"]` )
			.first().getAttribute( 'data-id' ) as string;

		await editor.removeElement( emptiedParagraphId );
		await expect( menu.locator( `[data-id="${ emptiedEntryId }"] [data-id="${ emptiedParagraphId }"]` ) ).toHaveCount( 0 );

		await editor.page.evaluate( () => ( window as unknown as EditorWindow ).$e.run( 'document/history/undo' ) );
		await expect( menu.locator( `[data-id="${ emptiedEntryId }"] [data-id="${ emptiedParagraphId }"]` ) ).toHaveCount( 1 );

		await editor.page.evaluate( ( id ) => {
			( window as unknown as EditorWindow ).$e.run( 'document/elements/delete', { container: ( window as unknown as EditorWindow ).elementor.getContainer( id ) } );
		}, emptiedParagraphId );

		// Assert - the entry stays in the editor and in the repeater
		await expect( getEntries( menu ) ).toHaveCount( 4 );
		await expect( getRows( field ) ).toHaveCount( 4 );

		// Act - reorder from the repeater (last row to the top); Structure entries are locked
		const lastRow = getRows( field ).last();

		await lastRow.hover();
		await lastRow.locator( '.class-item-sortable-trigger' ).dragTo( getRows( field ).first() );

		// Assert - the repeater and canvas follow
		await expect.poll( () => getEntryIds( menu ) ).toEqual( [ initialIds[ 3 ], initialIds[ 0 ], initialIds[ 1 ], initialIds[ 2 ] ] );
		await expect.poll( () => getRowLabels( field ) ).toEqual( [ 'Contact', 'Home', 'Services', 'About' ] );

		// Assert - frontend skips the emptied entry and keeps the order
		await editor.publishAndViewPage();
		await editor.waitForFrontendFonts();

		await expect( editor.page.locator( 'nav.e-menu ul > li' ) ).toHaveText( [ 'Contact', 'Home', 'About' ] );
	} );

	test( 'Structure panel nests the menu in a flexbox and lists every entry once expanded', async () => {
		// Arrange
		const menuId = await addMenu();
		const panel = await editor.openStructurePanel();
		const titles = editor.getStructureTitles();

		await editor.selectElementInStructurePanel( menuId );
		await editor.expandStructureNode( menuId );

		// Assert
		await expect( titles.filter( { hasText: /^Flexbox$/ } ) ).toHaveCount( 1 );
		await expect( titles.filter( { hasText: /^Menu$/ } ) ).toHaveCount( 1 );
		await expect( titles.filter( { hasText: /^Menu items$/ } ) ).toBeVisible();
		await expect( titles.filter( { hasText: /^Home$/ } ) ).toBeHidden();

		// Act
		await editor.expandAllStructureNodes();

		// Assert
		await expect( titles.filter( { hasText: /^Menu item$/ } ) ).toHaveCount( 4 );
		await expect( titles.filter( { hasText: /^Paragraph$/ } ) ).toHaveCount( 4 );

		for ( const name of [ 'Home', 'Services', 'About', 'Contact' ] ) {
			await expect( titles.filter( { hasText: new RegExp( `^${ name }$` ) } ) ).toHaveCount( 1 );
		}

		await expect( panel ).toHaveScreenshot( 'menu-structure-panel-expanded.png' );
	} );

	test( 'Frontend renders the menu as a nav with a list of entries', async () => {
		// Arrange
		await addMenu();

		// Act
		await editor.publishAndViewPage();
		await editor.waitForFrontendFonts();

		// Assert
		const nav = editor.page.locator( 'nav.e-menu' );

		await expect( nav ).toHaveAttribute( 'aria-label', 'Menu' );
		await expect( nav.locator( 'ul > li' ) ).toHaveText( [ 'Home', 'Services', 'About', 'Contact' ] );
		await expect( nav.locator( 'a' ) ).toHaveCount( 0 );
		await expect( nav ).toHaveScreenshot( 'menu-frontend-default.png' );
	} );

	test( 'Frontend renders a linked menu item as an anchor and the rest as spans', async () => {
		// Arrange
		const menuId = await addMenu();
		const firstItemId = await getMenuRoot( menuId )
			.locator( '[data-element_type="e-menu-item"]' )
			.first()
			.getAttribute( 'data-id' );

		await editor.applyElementSettings( firstItemId as string, {
			link: {
				$$type: 'link',
				value: { destination: { $$type: 'url', value: 'https://example.com/home' } },
			},
		} );

		await expect( getMenuRoot( menuId ).locator( 'a[href="https://example.com/home"]' ) ).toHaveCount( 1 );

		// Act
		await editor.publishAndViewPage();
		await editor.waitForFrontendFonts();

		// Assert
		const nav = editor.page.locator( 'nav.e-menu' );

		await expect( nav.locator( 'a' ) ).toHaveCount( 1 );
		await expect( nav.locator( 'a' ) ).toHaveAttribute( 'href', 'https://example.com/home' );
		await expect( nav.locator( 'a' ) ).toHaveText( 'Home' );
		await expect( nav.locator( 'li > span' ) ).toHaveCount( 3 );
		await expect( nav ).toHaveScreenshot( 'menu-frontend-with-link.png' );
	} );

	test( 'Frontend reflects added, removed and renamed entries after publish', async () => {
		// Arrange
		await addMenu();
		const field = await openMenuItemsControl();

		await field.getByRole( 'button', { name: 'Add item' } ).click();
		const secondItem = field.locator( 'ul.MuiList-root > li' ).nth( 1 );

		await secondItem.hover();
		await secondItem.getByRole( 'button', { name: 'Remove' } ).click();

		// Act
		await editor.publishAndViewPage();
		await editor.waitForFrontendFonts();

		// Assert
		const nav = editor.page.locator( 'nav.e-menu' );

		await expect( nav.locator( 'ul > li' ) ).toHaveText( [ 'Home', 'About', 'Contact', 'Menu item' ] );
		await expect( nav ).toHaveScreenshot( 'menu-frontend-after-edits.png' );
	} );

	test( 'Collapsed overlay menu scrolls within short viewport and locks page scroll', async () => {
		// Arrange
		await addMenu();
		await editor.publishAndViewPage();
		await editor.waitForFrontendFonts();
		await editor.page.setViewportSize( { width: 700, height: 500 } );

		await editor.page.evaluate( () => {
			const nav = document.querySelector( 'nav.e-menu' ) as HTMLElement;
			const header = nav.parentElement as HTMLElement;
			const root = document.querySelector( '.elementor' ) as HTMLElement;

			header.style.position = 'sticky';
			header.style.top = '0';
			header.style.zIndex = '100';

			const tallBody = document.createElement( 'div' );
			tallBody.style.height = '2500px';
			root.appendChild( tallBody );

			const firstEntry = nav.querySelector( ':scope > ul > li' ) as HTMLElement;
			const tallPanel = document.createElement( 'div' );
			tallPanel.style.height = '450px';
			firstEntry.appendChild( tallPanel );
		} );

		const nav = editor.page.locator( 'nav.e-menu' ).first();
		const toggle = nav.locator( ':scope > button[type="button"]' );
		const items = nav.locator( ':scope > ul' );

		// Act
		await toggle.click();
		await expect( items ).toBeVisible();

		// Assert — panel is clamped to viewport and locks page scroll
		const beforeWheel = await editor.page.evaluate( () => {
			const ul = document.querySelector( 'nav.e-menu > ul' ) as HTMLElement;
			const lastLi = ul.querySelector( ':scope > li:last-child' ) as HTMLElement;
			const rect = ul.getBoundingClientRect();

			return {
				htmlOverflow: document.documentElement.style.overflow,
				ulBottom: Math.round( rect.bottom ),
				ulCenter: { x: Math.round( rect.x + ( rect.width / 2 ) ), y: Math.round( rect.y + ( rect.height / 2 ) ) },
				lastBottom: Math.round( lastLi.getBoundingClientRect().bottom ),
			};
		} );

		expect( beforeWheel.htmlOverflow ).toBe( 'hidden' );
		expect( beforeWheel.ulBottom ).toBeLessThanOrEqual( 500 );
		expect( beforeWheel.lastBottom ).toBeGreaterThan( 500 );

		// Act — wheel inside the overlay panel
		await editor.page.mouse.move( beforeWheel.ulCenter.x, beforeWheel.ulCenter.y );
		await editor.page.mouse.wheel( 0, 800 );

		// Assert — panel scrolls to reveal the last item while page stays pinned
		await expect.poll( () => editor.page.evaluate( () => ( {
			scrolled: ( document.querySelector( 'nav.e-menu > ul' ) as HTMLElement ).scrollTop > 0,
			lastVisible: Math.round( ( document.querySelector( 'nav.e-menu > ul > li:last-child' ) as HTMLElement ).getBoundingClientRect().bottom ) <= 500,
			pageY: Math.round( window.scrollY ),
		} ) ) ).toEqual( { scrolled: true, lastVisible: true, pageY: 0 } );

		// Act — resize shorter while open
		await editor.page.setViewportSize( { width: 700, height: 320 } );

		// Assert — panel re-clamps to shorter viewport
		await expect.poll( () => editor.page.evaluate( () =>
			Math.round( ( document.querySelector( 'nav.e-menu > ul' ) as HTMLElement ).getBoundingClientRect().bottom ),
		) ).toBeLessThanOrEqual( 320 );

		// Act — resize past collapse breakpoint while open
		await editor.page.setViewportSize( { width: 1400, height: 500 } );

		// Assert — scroll lock and offset variable are released
		await expect.poll( () => editor.page.evaluate( () => ( {
			htmlOverflow: document.documentElement.style.overflow,
			topVar: ( document.querySelector( 'nav.e-menu' ) as HTMLElement ).style.getPropertyValue( '--e-menu-items-top' ),
		} ) ) ).toEqual( { htmlOverflow: '', topVar: '' } );
	} );

	test( 'Collapsed sticky overlay menu closes and unlocks page scroll after tapping a section link', async () => {
		// Arrange
		const menuId = await addMenu();
		const menuItemIds = await getMenuRoot( menuId )
			.locator( '[data-element_type="e-menu-item"]' )
			.evaluateAll( ( nodes ) => nodes.map( ( node ) => node.getAttribute( 'data-id' ) as string ) );

		await editor.applyElementSettings( menuItemIds[ 0 ], {
			link: {
				$$type: 'link',
				value: { destination: { $$type: 'url', value: '#' } },
			},
		} );
		await editor.applyElementSettings( menuItemIds[ 2 ], {
			link: {
				$$type: 'link',
				value: { destination: { $$type: 'url', value: '#about' } },
			},
		} );

		await editor.publishAndViewPage();
		await editor.waitForFrontendFonts();
		await editor.page.setViewportSize( { width: 390, height: 844 } );

		await editor.page.evaluate( () => {
			const nav = document.querySelector( 'nav.e-menu' ) as HTMLElement;
			const header = nav.parentElement as HTMLElement;
			const root = document.querySelector( '.elementor' ) as HTMLElement;

			header.style.position = 'sticky';
			header.style.top = '0';
			header.style.zIndex = '100';

			[ 'intro', 'about', 'contact' ].forEach( ( id ) => {
				const section = document.createElement( 'section' );
				section.id = id;
				section.style.height = '900px';
				root.appendChild( section );
			} );
		} );

		const nav = editor.page.locator( 'nav.e-menu' ).first();
		const toggle = nav.locator( ':scope > button[type="button"]' );
		const items = nav.locator( ':scope > ul' );

		// Act — open overlay menu
		await toggle.click();
		await expect( items ).toBeVisible();
		await expect( nav ).toHaveAttribute( 'data-e-open', 'true' );

		const overflowWhenOpen = await editor.page.evaluate( () => document.documentElement.style.overflow );

		expect( overflowWhenOpen ).toBe( 'hidden' );

		// Act — bare # link keeps menu open and locked
		await nav.locator( 'a[href="#"]' ).click();

		// Assert
		await expect( items ).toBeVisible();
		expect( await editor.page.evaluate( () => document.documentElement.style.overflow ) ).toBe( 'hidden' );

		// Act — tap section anchor link
		await nav.locator( 'a[href="#about"]' ).click();

		// Assert — menu closes, scroll lock clears, focus is not returned to toggle, page jumps to section
		await expect( items ).toBeHidden();
		await expect( nav ).not.toHaveAttribute( 'data-e-open', 'true' );
		await expect( toggle ).not.toBeFocused();

		const afterAnchor = await editor.page.evaluate( () => ( {
			htmlOverflow: document.documentElement.style.overflow,
			topVar: ( document.querySelector( 'nav.e-menu' ) as HTMLElement ).style.getPropertyValue( '--e-menu-items-top' ),
		} ) );

		expect( afterAnchor.htmlOverflow ).toBe( '' );
		expect( afterAnchor.topVar ).toBe( '' );
		await expect.poll( () => editor.page.evaluate( () => Math.round( window.scrollY ) ) )
			.toBeGreaterThan( 0 );

		const scrollYAfterAnchor = await editor.page.evaluate( () => Math.round( window.scrollY ) );

		// Act — scroll further down to verify page is unlocked
		await editor.page.mouse.move( 195, 422 );
		await editor.page.mouse.wheel( 0, 400 );

		// Assert
		await expect.poll( () => editor.page.evaluate( () => Math.round( window.scrollY ) ) )
			.toBeGreaterThan( scrollYAfterAnchor );
	} );
} );
