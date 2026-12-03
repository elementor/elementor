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
const DEFAULT_SVG_UPLOAD_MAX_HEIGHT = 140;
const ICON_PREVIEW_COLOR = '#000000';

type SvgMediaPreviewProps = {
	iconClassName: string | null;
	iconLibrary: string | null;
	isFetching: boolean;
	previewSize?: number;
	src: string | null;
};

export const SvgMediaPreview = ( {
	isFetching,
	src,
	iconClassName,
	iconLibrary,
	previewSize = DEFAULT_ICON_PREVIEW_SIZE,
}: SvgMediaPreviewProps ) => {
	const iconPreviewSize = previewSize;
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
		return <IconPreview icon={ selectedIcon } previewSize={ iconPreviewSize } />;
	}

	if ( shouldLoadIconCatalog && iconClassName && iconLibrary && isFontAwesomeLibrary ) {
		return (
			<IconPreview
				icon={ createLazyIcon( iconLibrary, iconClassName, iconPreviewSize ) }
				previewSize={ iconPreviewSize }
			/>
		);
	}

	if ( savedIconSvg ) {
		return (
			<IconPreview
				icon={ toSvgMarkupIcon( savedIconSvg, iconLibrary, iconClassName ) }
				previewSize={ iconPreviewSize }
			/>
		);
	}

	if ( shouldLoadIconCatalog ) {
		return <IconPreviewPlaceholder previewSize={ iconPreviewSize } />;
	}

	return <SvgPreview previewSize={ iconPreviewSize } src={ src } />;
};

const createLazyIcon = ( library: string, value: string, previewSize: number ): FontAwesome7Icon => ( {
	id: `${ library }:${ value }`,
	name: value,
	label: value,
	library,
	value,
	aliases: [],
	width: previewSize,
	height: previewSize,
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

const IconPreview = ( { icon, previewSize }: { icon: FontAwesome7Icon; previewSize: number } ) => (
	<Box sx={ { color: ICON_PREVIEW_COLOR, minHeight: previewSize, minWidth: previewSize } }>
		<FontAwesomeGlyph
			color={ ICON_PREVIEW_COLOR }
			icon={ icon }
			label={ __( 'Preview icon', 'elementor' ) }
			size={ previewSize }
		/>
	</Box>
);

const IconPreviewPlaceholder = ( { previewSize }: { previewSize: number } ) => (
	<Box
		aria-hidden
		sx={ {
			color: ICON_PREVIEW_COLOR,
			height: previewSize,
			width: previewSize,
		} }
	/>
);

const SvgPreview = ( { previewSize, src }: { previewSize: number; src: string | null } ) => {
	const maxHeight = previewSize < DEFAULT_SVG_UPLOAD_MAX_HEIGHT ? previewSize : DEFAULT_SVG_UPLOAD_MAX_HEIGHT;

	return (
		<CardMedia
			alt={ __( 'Preview SVG', 'elementor' ) }
			component="img"
			image={ src }
			sx={ {
				color: ICON_PREVIEW_COLOR,
				height: `${ previewSize }px`,
				maxHeight: `${ maxHeight }px`,
				objectFit: 'contain',
				width: `${ previewSize }px`,
			} }
		/>
	);
};
