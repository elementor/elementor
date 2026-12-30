import { expect, type Locator } from '@playwright/test';
import type EditorPage from '../../../pages/editor-page';
import { DisplayValue } from '../../../pages/atomic-elements-panel/style-tab';

export type EditorWindow = {
	$e: { run: ( cmd: string, args?: unknown ) => void };
	elementor: {
		getContainer: ( id: string ) => unknown;
		config: { elements: Record<string, unknown> };
	};
};

export const DESKTOP = { width: 1280, height: 800 };
export const TABLET = { width: 900, height: 800 };
export const MOBILE = { width: 400, height: 800 };

export const getMenuRoot = ( editor: EditorPage, menuId: string ): Locator => {
	return editor.getPreviewFrame().locator( editor.getWidgetSelector( menuId ) );
};

export const addMenu = async ( editor: EditorPage ): Promise<string> => {
	const menuId = await editor.v4Panel.addAtomicElementFromPanel( 'e-menu' );

	await expect( getMenuRoot( editor, menuId ) ).toHaveJSProperty( 'tagName', 'NAV' );

	return menuId;
};

export const getChildId = async ( root: Locator, elementType: string ): Promise<string> => {
	return await root.locator( `[data-element_type="${ elementType }"]` ).first().getAttribute( 'data-id' ) as string;
};

export const setMenuSettings = async ( editor: EditorPage, menuId: string, settings: Record<string, string> ) => {
	const typed = Object.fromEntries(
		Object.entries( settings ).map( ( [ key, value ] ) => [ key, { $$type: 'string', value } ] ),
	);

	await editor.applyElementSettings( menuId, typed );
};

export const styleItemsLayout = async (
	editor: EditorPage,
	menuId: string,
	flexDirection: 'row' | 'column',
	breakpoint?: 'tablet' | 'mobile',
) => {
	const itemsId = await getChildId( getMenuRoot( editor, menuId ), 'e-menu-items' );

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

export const viewFrontend = async ( editor: EditorPage ) => {
	await editor.publishAndViewPage();
	await editor.waitForFrontendFonts();
};

export const getNav = ( editor: EditorPage, index = 0 ): Locator => editor.page.locator( 'nav.e-menu' ).nth( index );
export const getToggle = ( nav: Locator ): Locator => nav.locator( ':scope > button[type="button"]' );
export const getItems = ( nav: Locator ): Locator => nav.locator( ':scope > ul' );
