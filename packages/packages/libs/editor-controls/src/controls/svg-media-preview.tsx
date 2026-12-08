import * as React from 'react';
import { useMemo } from 'react';
import { Box, CardMedia, CircularProgress } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { findFontAwesome7Icon, type FontAwesome7Icon } from './icon-library/font-awesome-7-catalog';
import { FontAwesomeGlyph } from './icon-library/font-awesome-glyph';
import { useIconLibraryProviderIcons, useProviderIconSvg } from './icon-library/icon-library-providers';
import { mergeIconsById } from './icon-library/merge-icons-by-id';
import { useFontAwesome7Catalog } from './icon-library/use-font-awesome-7-catalog';

const DEFAULT_ICON_PREVIEW_SIZE = 50;
const ICON_PREVIEW_COLOR = '#000000';

type SvgMediaPreviewProps = {
	isFetching: boolean;
	src: string | null;
	iconClassName: string | null;
	iconLibrary: string | null;
	// Compact contexts pass a small fixed size. Omitted, the card's original sizing applies.
	previewSize?: number;
};

export const SvgMediaPreview = ( {
	isFetching,
	src,
	iconClassName,
	iconLibrary,
	previewSize,
}: SvgMediaPreviewProps ) => {
	const iconSize = previewSize ?? DEFAULT_ICON_PREVIEW_SIZE;
	const shouldLoadIconCatalog = Boolean( iconClassName && iconLibrary );
	const { data: fontAwesomeIcons = [], isLoading: isFontAwesomeLoading } =
		useFontAwesome7Catalog( shouldLoadIconCatalog );
	const isFontAwesomeLibrary = Boolean( iconLibrary?.startsWith( 'fa-' ) );
	const { data: providerIcons = [], isLoading: isProviderLoading } = useIconLibraryProviderIcons(
		shouldLoadIconCatalog && ! isFontAwesomeLibrary
	);
	const icons = useMemo(
		() => mergeIconsById( fontAwesomeIcons, providerIcons ),
		[ fontAwesomeIcons, providerIcons ]
	);
	const selectedIcon = findFontAwesome7Icon( icons, iconClassName, iconLibrary );
	const isLoadingCatalog =
		shouldLoadIconCatalog && ( isFontAwesomeLoading || ( ! isFontAwesomeLibrary && isProviderLoading ) );
	const { data: savedIconSvg, isLoading: isSavedIconLoading } = useProviderIconSvg(
		iconLibrary,
		iconClassName,
		shouldLoadIconCatalog && ! isLoadingCatalog && ! selectedIcon && ! isFontAwesomeLibrary
	);

	if ( isFetching || isLoadingCatalog || isSavedIconLoading ) {
		return <CircularProgress role="progressbar" aria-label={ __( 'Loading icon', 'elementor' ) } />;
	}

	if ( selectedIcon ) {
		return <IconPreview icon={ selectedIcon } size={ iconSize } />;
	}

	if ( shouldLoadIconCatalog && iconClassName && iconLibrary && isFontAwesomeLibrary ) {
		return <IconPreview icon={ createLazyIcon( iconLibrary, iconClassName, iconSize ) } size={ iconSize } />;
	}

	if ( savedIconSvg ) {
		return <IconPreview icon={ toSvgMarkupIcon( savedIconSvg, iconLibrary, iconClassName ) } size={ iconSize } />;
	}

	if ( shouldLoadIconCatalog ) {
		return <IconPreviewPlaceholder size={ iconSize } />;
	}

	return <SvgPreview src={ src } compactSize={ previewSize } />;
};

const createLazyIcon = ( library: string, value: string, size: number ): FontAwesome7Icon => ( {
	id: `${ library }:${ value }`,
	name: value,
	label: value,
	library,
	value,
	aliases: [],
	width: size,
	height: size,
	paths: [],
	lazySvg: true,
} );

const toSvgMarkupIcon = ( svgMarkup: string, library: string | null, value: string | null ): FontAwesome7Icon => ( {
	id: `${ library }:${ value }`,
	label: value ?? '',
	library: library ?? '',
	value: value ?? '',
	name: value ?? '',
	aliases: [],
	width: 0,
	height: 0,
	paths: [],
	svgMarkup,
} );

const IconPreview = ( { icon, size }: { icon: FontAwesome7Icon; size: number } ) => (
	<Box sx={ { color: ICON_PREVIEW_COLOR, minWidth: size, minHeight: size } }>
		<FontAwesomeGlyph
			icon={ icon }
			size={ size }
			color={ ICON_PREVIEW_COLOR }
			label={ __( 'Preview icon', 'elementor' ) }
		/>
	</Box>
);

const IconPreviewPlaceholder = ( { size }: { size: number } ) => (
	<Box
		aria-hidden
		sx={ {
			width: size,
			height: size,
			color: ICON_PREVIEW_COLOR,
		} }
	/>
);

const SvgPreview = ( { src, compactSize }: { src: string | null; compactSize?: number } ) => (
	<CardMedia
		component="img"
		image={ src }
		alt={ __( 'Preview SVG', 'elementor' ) }
		sx={
			compactSize
				? { width: compactSize, height: compactSize, objectFit: 'contain', color: ICON_PREVIEW_COLOR }
				: { maxHeight: '140px', width: `${ DEFAULT_ICON_PREVIEW_SIZE }px`, color: ICON_PREVIEW_COLOR }
		}
	/>
);
