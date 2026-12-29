import { thirdPartyNotices } from './noticeData';

export function ThirdPartyNotices() {
  return (
    <footer aria-label="第三方授權">
      <details>
        <summary>第三方授權</summary>
        <ul>
          {thirdPartyNotices.map((notice) => (
            <li key={notice.name}>
              <a href={notice.projectUrl}>{notice.name}</a>（{notice.usage}）：
              <a href={notice.licenseUrl}>{notice.license}</a>
              <br />
              <small>{notice.copyright}</small>
            </li>
          ))}
        </ul>
      </details>
    </footer>
  );
}
