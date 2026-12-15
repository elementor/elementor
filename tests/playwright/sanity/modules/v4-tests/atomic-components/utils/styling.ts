import { Page } from '@playwright/test';

export const openStyleSection = async ( page: Page, sectionName: string ): Promise< void > => {
	const sectionButton = page.locator( '.MuiButtonBase-root', { hasText: new RegExp( sectionName, 'i' ) } );
	const contentSelector = await sectionButton.getAttribute( 'aria-controls' );
	const isContentVisible = await page.evaluate( ( selector ) => {
		return !! document.getElementById( selector );
	}, contentSelector );

	if ( ! isContentVisible ) {
		await sectionButton.click();
	}

	const showMoreBtn = page.locator( `[aria-label="${ sectionName } section content"] [aria-label="Show more"]` );
	const isShowMoreVisible = await showMoreBtn.isVisible().catch( () => false );
	if ( isShowMoreVisible ) {
		await showMoreBtn.click();
	}
};

export const closeStyleSection = async ( page: Page, sectionName: string ): Promise< void > => {
	const sectionButton = page.locator( '.MuiButtonBase-root', { hasText: new RegExp( sectionName, 'i' ) } );
	const contentSelector = await sectionButton.getAttribute( 'aria-controls' );
	const isContentVisible = await page.evaluate( ( selector ) => {
		return !! document.getElementById( selector );
	}, contentSelector );

	if ( isContentVisible ) {
		await sectionButton.click();
	}
};

export const setBackgroundColor = async ( page: Page, color: string ): Promise< void > => {
	const sectionContent = page.locator( '[aria-label="Background section content"]' );
	const labelRegex = /^Color$/i;
	const control = sectionContent.locator( 'label', { hasText: labelRegex } ).nth( 0 ).locator( '../../..' );
	const input = control.locator( 'input' );

	await input.clear();
	await input.fill( color );
	await input.blur();
};

export const setBorder = async ( page: Page, { color = 'rgb(0, 0, 0)', width = 1, type = 'solid', radius = 0 }: {color?: string, width?: number, type?: string, radius?: number } ): Promise< void > => {
	const sectionContent = page.locator( '[aria-label="Border section content"]' );

	const colorControl = sectionContent.locator( 'label', { hasText: /^Border color$/i } ).nth( 0 ).locator( '../../..' ).locator( 'input' );
	await colorControl.clear();
	await colorControl.fill( color );
	await colorControl.blur();

	const widthControl = sectionContent.locator( 'label', { hasText: /^Border width$/i } ).nth( 0 ).locator( '../../..' ).locator( 'input' );
	await widthControl.clear();
	await widthControl.fill( width.toString() );
	await widthControl.blur();

	const typeControl = sectionContent.locator( 'label', { hasText: /^Border type$/i } ).nth( 0 ).locator( '../../..' ).locator( 'input' );
	await typeControl.clear();
	await typeControl.fill( type );
	await typeControl.blur();

	const radiusControl = sectionContent.locator( 'label', { hasText: /^Border radius$/i } ).nth( 0 ).locator( '../../..' ).locator( 'input' );
	await radiusControl.clear();
	await radiusControl.fill( radius.toString() );
	await radiusControl.blur();
};

export const setLayout = async ( page: Page, { display = 'block', flexDirection = 'Row', gap = 0 }: {display?: string, flexDirection?: string, gap?: number } ): Promise< void > => {
	const sectionContent = page.locator( '[aria-label="Layout section content"]' );

	const displayControl = sectionContent.locator( 'label', { hasText: /^Display$/i } ).nth( 0 ).locator( '../../..' ).locator( 'button', { hasText: display } );
	await displayControl.click();

	if ( 'flex' === display ) {
		const flexDirectionControl = sectionContent.locator( 'label', { hasText: /^Direction$/i } ).nth( 0 ).locator( '../../..' ).locator( `button[aria-label="${ flexDirection }"]` );
		await flexDirectionControl.click();
	}

	if ( 'flex' === display && gap ) {
		const colGapControl = sectionContent.locator( 'label', { hasText: /^Gaps$/i } ).nth( 0 ).locator( '../../..' ).locator( 'input' ).nth( 0 );
		const rowGapControl = sectionContent.locator( 'label', { hasText: /^Gaps$/i } ).nth( 0 ).locator( '../../..' ).locator( 'input' ).nth( 1 );

		await colGapControl.clear();
		await colGapControl.fill( gap.toString() );
		await colGapControl.blur();

		await rowGapControl.clear();
		await rowGapControl.fill( gap.toString() );
		await rowGapControl.blur();
	}
};

export const setSpacing = async ( page: Page, { padding = 0, margin = 0 }: {padding?: number, margin?: number } ): Promise< void > => {
	const sectionContent = page.locator( '[aria-label="Spacing section content"]' );

	const marginControl = sectionContent.locator( 'input' ).nth( 0 );
	await marginControl.clear();
	await marginControl.fill( margin.toString() );
	await marginControl.blur();

	const paddingControl = sectionContent.locator( 'input' ).nth( 4 );
	await paddingControl.clear();
	await paddingControl.fill( padding.toString() );
	await paddingControl.blur();
};

export const setSize = async ( page: Page, { width, height }: {width?: number, height?: number } ): Promise< void > => {
	const sectionContent = page.locator( '[aria-label="Size section content"]' );

	if ( width ) {
		const widthControl = sectionContent.locator( 'label', { hasText: /^Width$/i } ).nth( 0 ).locator( '../../..' ).locator( 'input' );
		await widthControl.clear();
		await widthControl.fill( width.toString() );
		await widthControl.blur();
	}

	if ( height ) {
		const heightControl = sectionContent.locator( 'label', { hasText: /^Height$/i } ).nth( 0 ).locator( '../../..' ).locator( 'input' );
		await heightControl.clear();
		await heightControl.fill( height.toString() );
		await heightControl.blur();
	}
};

export const setTypography = async ( page: Page, { color = 'rgb(0, 0, 0)', fontSize = 16, fontFamily = 'Arial' }: {color?: string, fontSize?: number, fontFamily?: string } ): Promise< void > => {
	const sectionContent = page.locator( '[aria-label="Typography section content"]' );

	const fontSizeControl = sectionContent.locator( 'label', { hasText: /^Font size$/i } ).nth( 0 ).locator( '../../..' ).locator( 'input' );
	await fontSizeControl.clear();
	await fontSizeControl.fill( fontSize.toString() );
	await fontSizeControl.blur();

	const fontFamilySelect = sectionContent.locator( 'label', { hasText: /^Font family$/i } ).nth( 0 ).locator( '../../..' ).locator( '[role="button"][aria-label="Font family"]' );
	await fontFamilySelect.click();
	const fontFamilyInput = page.locator( 'input#font-family-selector-search' );
	await fontFamilyInput.fill( fontFamily );
	const fontFamilyOption = page.getByText( fontFamily, { exact: true } ).last();
	await fontFamilyOption.scrollIntoViewIfNeeded();
	await fontFamilyOption.click();

	const colorControl = sectionContent.locator( 'label', { hasText: /^Text color$/i } ).nth( 0 ).locator( '../../..' ).locator( 'input' );
	await colorControl.clear();
	await colorControl.fill( color );
	await colorControl.blur();
};
