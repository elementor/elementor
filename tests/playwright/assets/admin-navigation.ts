import { wpCli } from './wp-cli';

const ADMIN_NAVIGATION_OPTION = 'elementor_experiment-e_admin_navigation';

type AdminNavigationState = 'active' | 'inactive' | 'default';

export const setAdminNavigation = ( state: AdminNavigationState ) => wpCli( `wp option update ${ ADMIN_NAVIGATION_OPTION } ${ state }` );

// The admin navigation is on by default, tests of the legacy screens (sidebar navigation, Home screen) switch it off.
export const useLegacyAdminNavigation = () => setAdminNavigation( 'inactive' );

export const resetAdminNavigation = () => setAdminNavigation( 'default' );
