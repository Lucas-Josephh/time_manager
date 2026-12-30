import { Avatar } from 'antd';
import './UserSummary.scss';

type UserSummaryProps = {
  firstName: string;
  lastName: string;
  userRole?: string;
};

export default function UserSummary({
  firstName,
  lastName,
  userRole,
}: UserSummaryProps) {
  return (
    <div className="user-summary">
      <Avatar>
        {firstName[0]}
        {lastName[0]}
      </Avatar>
      <div className="user-summary_details">
        <p className="user-summary_name">{`${firstName} ${lastName}`.trim()}</p>
        <p className="user-summary_role">{userRole}</p>
      </div>
    </div>
  );
}
