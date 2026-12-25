import ProfileMenuItem, { type ProfileMenuItemProps } from "./ProfileMenuItem";

const ProfileMenu = ({ items }: { items: ProfileMenuItemProps[] }) => (
  <ul className="menu">
    {items.map((item) => (
      <ProfileMenuItem key={item.title} {...item} />
    ))}
  </ul>
);

export default ProfileMenu;
