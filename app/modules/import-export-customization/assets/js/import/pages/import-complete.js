import { useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from '@reach/router';
import { Alert, AlertTitle, Button, Stack, Box, Typography, Link } from '@elementor/ui';
import { __ } from '@wordpress/i18n';
import { BaseLayout, TopBar, Footer, PageHeader, CenteredContent, CompleteIcon, CompleteHeading, CompleteSummary } from '../../shared/components';
import { useImportContext } from '../context/import-context';
import { AppsEventTracking } from 'elementor-app/event-track/apps-event-tracking';
import { buildKitSettingsSummary } from '../../shared/utils/utils';
import useReturnToRedirect from '../../shared/hooks/use-return-to-redirect';

function getCodeEffectsMessage( { hasCodeEffectsInFile, wasCodeEffectsImportChosen, failedCount } ) {
	if ( ! hasCodeEffectsInFile ) {
		return null;
	}

	if ( ! wasCodeEffectsImportChosen ) {
		return __( 'Interactions that run custom code were left out of this import.', 'elementor' );
	}

	if ( failedCount > 0 ) {
		return __( 'Some interactions that run custom code were left out because their code file was changed.', 'elementor' );
	}

	return null;
}

export default function ImportComplete() {
	const { data, isCompleted, runnersState } = useImportContext();
	const { includes, analytics, uploadedData, duration } = data;
	const navigate = useNavigate();
	const { attemptRedirect } = useReturnToRedirect( data.returnTo );

	const handleDone = () => {
		if ( attemptRedirect() ) {
			return;
		}

		window.top.location = elementorAppConfig.admin_url;
	};

	const title = data?.uploadedData?.manifest?.title || '';
	const kitId = data?.kitUploadParams?.id || '';

	const getTemplatesSummary = useCallback( () => {
		const templatesSummary = runnersState?.templates?.succeed_summary;

		if ( ! templatesSummary ) {
			return __( 'No templates imported', 'elementor' );
		}

		const summaryTitles = elementorAppConfig[ 'import-export-customization' ]?.summaryTitles?.templates || {};

		const summaryParts = Object.entries( templatesSummary )
			.map( ( [ docType, count ] ) => {
				const label = summaryTitles[ docType ];
				if ( ! label ) {
					return null;
				}

				const itemTitle = count > 1 ? label.plural : label.single;
				return `${ count } ${ itemTitle }`;
			} ).filter( ( part ) => part !== null );

		return summaryParts.length > 0 ? summaryParts.join( ' | ' ) : __( 'No templates imported', 'elementor' );
	}, [ runnersState?.templates?.succeed_summary ] );

	const getContentSummary = useCallback( () => {
		const elementorContent = runnersState?.[ 'elementor-content' ];
		const wpContent = runnersState?.[ 'wp-content' ];
		const content = runnersState?.content;
		const taxonomies = runnersState?.taxonomies;

		const contentCounts = {};
		const summaryTitles = elementorAppConfig[ 'import-export-customization' ]?.summaryTitles?.content || {};

		const countSucceedItems = ( contentSection ) => {
			if ( ! contentSection ) {
				return {};
			}

			const counts = {};
			Object.entries( contentSection ).forEach( ( [ docType, result ] ) => {
				if ( result?.succeed && Object.keys( result.succeed ).length > 0 ) {
					counts[ docType ] = ( counts[ docType ] || 0 ) + Object.keys( result.succeed ).length;
				}
			} );
			return counts;
		};

		const wpContentCounts = countSucceedItems( wpContent );
		const contentCountsFromContent = countSucceedItems( content );
		const elementorContentCounts = countSucceedItems( elementorContent );

		[ wpContentCounts, contentCountsFromContent, elementorContentCounts ].forEach( ( counts ) => {
			Object.entries( counts ).forEach( ( [ docType, count ] ) => {
				contentCounts[ docType ] = ( contentCounts[ docType ] || 0 ) + count;
			} );
		} );

		let totalTaxonomies = 0;
		if ( taxonomies ) {
			Object.values( taxonomies ).forEach( ( taxonomy ) => {
				Object.values( taxonomy ).forEach( ( terms ) => {
					totalTaxonomies += terms.length;
				} );
			} );
		}

		let totalNavMenuItems = 0;
		[ wpContent, content, elementorContent ].forEach( ( contentSection ) => {
			if ( contentSection?.nav_menu_item?.succeed ) {
				totalNavMenuItems += Object.keys( contentSection.nav_menu_item.succeed ).length;
			}
		} );

		const hasContent = Object.keys( contentCounts ).length > 0 || totalTaxonomies > 0 || totalNavMenuItems > 0;

		if ( ! hasContent ) {
			return __( 'No content imported', 'elementor' );
		}

		const summaryParts = [];

		Object.entries( contentCounts ).forEach( ( [ docType, count ] ) => {
			const label = summaryTitles[ docType ];
			if ( label && count > 0 ) {
				const itemTitle = count > 1 ? label.plural : label.single;
				summaryParts.push( `${ count } ${ itemTitle }` );
			}
		} );

		if ( totalTaxonomies > 0 ) {
			const taxonomyLabel = totalTaxonomies > 1 ? __( 'Taxonomies', 'elementor' ) : __( 'Taxonomy', 'elementor' );
			summaryParts.push( `${ totalTaxonomies } ${ taxonomyLabel }` );
		}

		if ( totalNavMenuItems > 0 ) {
			const menuLabel = totalNavMenuItems > 1 ? __( 'Menus', 'elementor' ) : __( 'Menu', 'elementor' );
			summaryParts.push( `${ totalNavMenuItems } ${ menuLabel }` );
		}

		return summaryParts.length > 0 ? summaryParts.join( ' | ' ) : __( 'No content imported', 'elementor' );
	}, [ runnersState ] );

	const getPluginsSummary = useCallback( () => {
		const plugins = Array.isArray( runnersState?.plugins ) ? runnersState?.plugins : Object.values( runnersState?.plugins || {} );
		return plugins.length ? plugins.join( ' | ' ) : __( 'No plugins imported', 'elementor' );
	}, [ runnersState?.plugins ] );

	const getSettingsSummary = useCallback( () => {
		const siteSettings = data.includes.includes( 'settings' )
			? data?.customization?.settings || data?.uploadedData?.manifest[ 'site-settings' ] || {}
			: {};

		if ( ! Object.keys( siteSettings ).length || ! Object.keys( runnersState[ 'site-settings' ] || {} ).length ) {
			return __( 'No settings imported', 'elementor' );
		}

		const summary = buildKitSettingsSummary( siteSettings );

		return summary.length > 0 ? summary : __( 'No settings imported', 'elementor' );
	}, [ data, runnersState ] );

	const summaryData = useMemo( () => ( {
		content: {
			title: __( 'Content', 'elementor' ),
			subTitle: getContentSummary(),
		},
		templates: {
			title: __( 'Templates', 'elementor' ),
			subTitle: getTemplatesSummary(),
		},
		settings: {
			title: __( 'Site settings', 'elementor' ),
			subTitle: getSettingsSummary(),
		},
		plugins: {
			title: __( 'Plugins', 'elementor' ),
			subTitle: getPluginsSummary(),
		},
	} ), [ getPluginsSummary, getTemplatesSummary, getSettingsSummary, getContentSummary ] );

	useEffect( () => {
		if ( ! isCompleted ) {
			navigate( '/import-customization', { replace: true } );
		}
	}, [ isCompleted, navigate ] );

	const footerContent = (
		<Stack direction="row" spacing={ 1 }>
			<Button
				variant="outlined"
				color="secondary"
				size="small"
				data-testid="see-it-live-button"
				href={ elementorAppConfig?.home_url }
				target="_blank"
			>
				{ __( 'See it Live', 'elementor' ) }
			</Button>
			<Button
				variant="contained"
				color="primary"
				size="small"
				onClick={ handleDone }
				data-testid="close-button"
			>
				{ __( 'Close', 'elementor' ) }
			</Button>
		</Stack>
	);

	const headerContent = (
		<PageHeader title={ __( 'Import', 'elementor' ) } />
	);

	useEffect( () => {
		AppsEventTracking.sendPageViewsWebsiteTemplates( elementorCommon.eventsManager.config.secondaryLocations.kitLibrary.kitImportSummary );
	}, [] );

	const skippedPlugins = runnersState?.pluginsSkipped || [];

	const hasCodeEffectsInFile = !! uploadedData?.code_effects?.has_code_effects;
	const wasCodeEffectsImportChosen = !! data.customization?.[ 'code-effects' ]?.import;
	const failedCodeEffects = runnersState?.[ 'code-effects' ]?.failed || [];
	const codeEffectsMessage = getCodeEffectsMessage( { hasCodeEffectsInFile, wasCodeEffectsImportChosen, failedCount: failedCodeEffects.length } );

	const kitSource = data?.kitUploadParams?.source || 'file';
	const isFromKitsLibrary = 'kit-library' === kitSource;

	useEffect( () => {
		AppsEventTracking.sendImportKitCustomization( {
			kit_source: kitSource,
			kit_import_content: includes.includes( 'content' ),
			kit_import_templates: includes.includes( 'templates' ),
			kit_import_settings: includes.includes( 'settings' ),
			kit_import_plugins: includes.includes( 'plugins' ),
			kit_import_deselected: analytics?.customization,
			kit_description: !! uploadedData?.manifest?.description,
			...( kitId && isFromKitsLibrary && { kit_import_id: kitId } ),
			...( title && isFromKitsLibrary && { kit_import_title: title } ),
			...( duration && { kit_import_duration: duration } ),
		} );
	}, [ includes, analytics, uploadedData, data, kitId, title, duration, kitSource, isFromKitsLibrary ] );

	return (
		<BaseLayout
			topBar={ <TopBar>{ headerContent }</TopBar> }
			footer={ <Footer>{ footerContent }</Footer> }
		>
			<CenteredContent hasFooter={ true } maxWidth="800px">
				<Stack spacing={ 3 } alignItems="center" data-testid="import-complete-content">
					<CompleteIcon
						imageSrc={ elementorAppConfig.assets_url + 'images/kit-is-live.svg' }
						altText={ __( 'Kit is live illustration', 'elementor' ) }
						testId="import-complete-icon"
					/>

					<CompleteHeading
						title={ __( 'Your website template is now live on your site!', 'elementor' ) }
						subtitle={ __( 'You\'ve imported and applied the following to your site:', 'elementor' ) }
						testId="import-complete-heading"
					/>

					<CompleteSummary
						summaryData={ summaryData }
						testId="import-complete-summary"
					/>

					{ skippedPlugins.length > 0 && (
						<Alert
							severity="warning"
							sx={ { width: '100%', textAlign: 'start', '& .MuiAlertTitle-root': { fontWeight: 'bold' } } }
							data-testid="import-complete-skipped-plugins"
						>
							<Box>
								<AlertTitle>{ __( 'Some plugins couldn’t be installed', 'elementor' ) }</AlertTitle>
								<Typography variant="body2">
									{ __( 'You don’t have permission to install or activate the following plugins:', 'elementor' ) }
								</Typography>
								<Box component="ul" sx={ { my: 1, paddingInlineStart: 2.5 } }>
									{ skippedPlugins.map( ( pluginName ) => (
										<Typography component="li" variant="body2" key={ pluginName }>{ pluginName }</Typography>
									) ) }
								</Box>
								<Typography variant="body2">
									{ __( 'Contact your site administrator to install or activate these plugins.', 'elementor' ) }
								</Typography>
							</Box>
						</Alert>
					) }

					{ codeEffectsMessage && (
						<Alert
							severity="warning"
							sx={ { width: '100%', textAlign: 'start' } }
							data-testid="import-complete-code-effects"
						>
							{ codeEffectsMessage }
						</Alert>
					) }

					<Box mt={ 2 }>
						<Stack direction="row" justifyContent="center" alignItems="center" spacing={ 3 }>
							<Typography variant="body2" color="text.secondary">
								{ __( 'Build sites faster with Website Templates.', 'elementor' ) }
								<Link href="https://go.elementor.com/app-what-are-kits" color="info.light" target="_blank" sx={ { ml: 1, textDecoration: 'none' } }>
									{ __( 'Show me how', 'elementor' ) }
								</Link>
							</Typography>
						</Stack>
					</Box>
				</Stack>
			</CenteredContent>
		</BaseLayout>
	);
}
